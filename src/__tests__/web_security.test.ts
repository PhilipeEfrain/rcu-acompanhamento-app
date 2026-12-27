import assert from 'node:assert/strict';
import {
  createWebKeyManager,
  KeyMetaStorage,
  encryptTextWithPassphrase,
  decryptTextWithPassphrase,
} from '../security/webKeyManager';
import { createWebCryptoStorage, WebKvBackend, WebStoreName } from '../storage/webCryptoStorage';
import {
  buildBackupBundle,
  serializeBackup,
  parseBackup,
  restoreBackupBundle,
} from '../storage/backupService';

function createMemoryStorage(): KeyMetaStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function createMemoryKvBackend(): WebKvBackend {
  const stores: Record<WebStoreName, Map<string, { id: string; payload: string }>> = {
    daily_symptom_logs: new Map(),
    medications: new Map(),
    medication_logs: new Map(),
  };
  return {
    async put(store, item) {
      stores[store].set(item.id, item);
    },
    async get(store, id) {
      return stores[store].get(id) ?? null;
    },
    async getAll(store) {
      return Array.from(stores[store].values());
    },
    async delete(store, id) {
      stores[store].delete(id);
    },
    async clear(store) {
      stores[store].clear();
    },
    async deleteDatabase() {
      stores.daily_symptom_logs.clear();
      stores.medications.clear();
      stores.medication_logs.clear();
    },
  };
}

async function runTests() {
  console.log('\n=== [Web Security Suite] Validando Key Manager & Criptografia ===');

  const storage = createMemoryStorage();
  const manager = createWebKeyManager(storage);

  assert.equal(manager.getSecurityMode(), 'uninitialized');
  assert.equal(manager.isUnlocked(), false);

  // 1. Setup protected mode
  const { recoveryKey } = await manager.setupProtected('2468');
  assert.ok(recoveryKey.length >= 24, 'Recovery key deve ser gerada');
  assert.equal(manager.getSecurityMode(), 'protected');
  assert.equal(manager.isUnlocked(), true);

  // 2. Encrypt & decrypt while unlocked
  const secretNote = JSON.stringify({ notes: 'Dia tranquilo, boa hidratacao', painLevel: 1 });
  const encrypted = await manager.encryptString(secretNote);
  assert.ok(encrypted.startsWith('v1:'), 'Payload deve ter prefixo v1:');
  assert.ok(!encrypted.includes('hidratacao'), 'Texto plano nao pode vazar no ciphertext');

  const decrypted = await manager.decryptString(encrypted);
  assert.equal(decrypted, secretNote);

  // 3. Lock wipes DEK from RAM
  manager.lock();
  assert.equal(manager.isUnlocked(), false);
  await assert.rejects(() => manager.decryptString(encrypted), /locked/i);

  // 4. Wrong PIN fails, right PIN unlocks
  const wrongUnlock = await manager.unlockWithPin('0000');
  assert.equal(wrongUnlock, false);
  assert.equal(manager.isUnlocked(), false);

  const rightUnlock = await manager.unlockWithPin('2468');
  assert.equal(rightUnlock, true);
  assert.equal(manager.isUnlocked(), true);
  assert.equal(await manager.decryptString(encrypted), secretNote);

  // 5. Reset PIN using Recovery Key (without losing encrypted data!)
  manager.lock();
  const badReset = await manager.resetPinWithRecoveryKey('AAAA-BBBB-CCCC-DDDD-EEEE-FFFF', '9999');
  assert.equal(badReset, false);

  const goodReset = await manager.resetPinWithRecoveryKey(recoveryKey.toLowerCase(), '9999');
  assert.equal(goodReset, true);
  assert.equal(manager.isUnlocked(), true);
  assert.equal(await manager.decryptString(encrypted), secretNote);

  // Old PIN must fail, new PIN must succeed
  manager.lock();
  assert.equal(await manager.unlockWithPin('2468'), false);
  assert.equal(await manager.unlockWithPin('9999'), true);

  // 6. Passphrase helper (used by encrypted backup)
  const wrapped = await encryptTextWithPassphrase('backup-payload', 'my-secret-pass');
  const unwrapped = await decryptTextWithPassphrase(
    wrapped.payload,
    'my-secret-pass',
    wrapped.salt,
    wrapped.iterations
  );
  assert.equal(unwrapped, 'backup-payload');
  await assert.rejects(() =>
    decryptTextWithPassphrase(wrapped.payload, 'wrong-pass', wrapped.salt, wrapped.iterations)
  );

  // 7. Wipe metadata
  manager.clearSecurityMeta();
  assert.equal(manager.getSecurityMode(), 'uninitialized');
  assert.equal(manager.isUnlocked(), false);

  // 8. Unprotected mode
  manager.setupUnprotected();
  assert.equal(manager.getSecurityMode(), 'unprotected');
  assert.equal(manager.isUnlocked(), true);
  assert.equal(await manager.encryptString('plain'), 'plain');

  // 9. WebCryptoStorage (Encrypted IndexedDB adapter)
  const kvBackend = createMemoryKvBackend();
  const securedManager = createWebKeyManager(createMemoryStorage());
  await securedManager.setupProtected('1357');
  const webStore = createWebCryptoStorage(securedManager, kvBackend);

  await webStore.putRecord('daily_symptom_logs', {
    id: 'log_1',
    date: '2026-12-24',
    notes: 'Sensitive note should be encrypted',
  });

  const rawEnvelope = await kvBackend.get('daily_symptom_logs', 'log_1');
  if (!rawEnvelope) {
    throw new Error('Expected rawEnvelope to exist');
  }
  assert.ok(rawEnvelope.payload.startsWith('v1:'));
  assert.ok(!rawEnvelope.payload.includes('Sensitive note'));

  const fetched = await webStore.getRecord<{ id: string; notes: string }>('daily_symptom_logs', 'log_1');
  assert.equal(fetched?.notes, 'Sensitive note should be encrypted');

  securedManager.lock();
  await assert.rejects(() => webStore.getAllRecords('daily_symptom_logs'), /locked/i);

  await securedManager.unlockWithPin('1357');
  const all = await webStore.getAllRecords<{ id: string }>('daily_symptom_logs');
  assert.equal(all.length, 1);

  await webStore.clearAllStores();
  assert.equal((await webStore.getAllRecords('daily_symptom_logs')).length, 0);

  // 10. Backup & Restore (Encrypted + Idempotent)
  const bundle = buildBackupBundle(
    [
      {
        id: 'sym_1',
        date: '2026-12-24',
        bristolType: 'type_4',
        bloodPresence: 'none',
        painLevel: 1,
        severity: 'remission',
        createdAt: 1700000000000,
      },
    ],
    [
      {
        id: 'med_1',
        name: 'Hidratacao Matinal',
        dosage: '500ml',
        frequency: 'daily',
        times: ['08:00'],
        active: true,
        createdAt: 1700000000000,
      },
    ],
    [
      {
        id: 'mlog_med_1_2026-12-24_0',
        medicationId: 'med_1',
        date: '2026-12-24',
        doseIndex: 0,
        status: 'taken',
        takenAt: 1700000001000,
      },
    ]
  );

  const encryptedBackup = await serializeBackup(bundle, 'backup-pass-123');
  assert.ok(!encryptedBackup.includes('Hidratacao Matinal'), 'Backup cifrado nao pode expor dados');

  await assert.rejects(() => parseBackup(encryptedBackup), /BACKUP_PASSPHRASE_REQUIRED/);
  await assert.rejects(
    () => parseBackup(encryptedBackup, 'wrong-pass'),
    /BACKUP_INVALID_PASSPHRASE/
  );

  const parsedBundle = await parseBackup(encryptedBackup, 'backup-pass-123');
  const restoredSymptoms = new Map<string, unknown>();
  const restoredMeds = new Map<string, unknown>();
  const restoredMedLogs = new Map<string, unknown>();

  const deps = {
    saveSymptom: async (e: { id?: string }) => {
      restoredSymptoms.set(e.id || 'x', e);
    },
    saveMedication: async (m: { id?: string }) => {
      restoredMeds.set(m.id || 'x', m);
    },
    saveMedicationLog: async (l: { id: string }) => {
      restoredMedLogs.set(l.id, l);
    },
  };

  const summary1 = await restoreBackupBundle(parsedBundle, deps);
  const summary2 = await restoreBackupBundle(parsedBundle, deps);
  assert.equal(summary1.symptomsCount, 1);
  assert.equal(summary2.medicationsCount, 1);
  assert.equal(restoredSymptoms.size, 1, 'Restore deve ser idempotente por id');
  assert.equal(restoredMeds.size, 1);
  assert.equal(restoredMedLogs.size, 1);

  // 7. Legacy array backup compatibility (DailySymptomEntry[])
  const legacyJson = JSON.stringify([
    {
      id: 'bm_legacy_1',
      date: '2026-12-24',
      time: '08:00',
      bristolType: 'type_4',
      bloodPresence: 'none',
      painLevel: 0,
      severity: 'remission',
      createdAt: 1700000000000,
    },
  ]);
  const legacyBundle = await parseBackup(legacyJson);
  assert.equal(legacyBundle.schemaVersion, 1);
  assert.equal(legacyBundle.data.daily_symptom_logs.length, 1);
  assert.equal(legacyBundle.data.medications.length, 0);
  assert.equal(legacyBundle.data.medication_logs.length, 0);

  await assert.rejects(() => parseBackup(JSON.stringify([{ foo: 'bar' }])), /BACKUP_INVALID_FORMAT/);

  console.log('✔ Todos os testes de Web Key Manager, AES-GCM, Storage & Backup/Restore passaram!');
}

runTests().catch((err) => {
  console.error('❌ Falha nos testes de Web Security:', err);
  process.exit(1);
});
