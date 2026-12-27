const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SERVICE_CLASS_NAME = 'QuickLogTileService';
const QUICK_ENTRY_URI = 'rcu-acompanhamento://quick-action/new-entry';

function getKotlinTileServiceSource(packageName) {
  return `package ${packageName}

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

class ${SERVICE_CLASS_NAME} : TileService() {

  override fun onStartListening() {
    super.onStartListening()
    val tile = qsTile ?: return
    tile.state = Tile.STATE_INACTIVE
    tile.label = getString(R.string.quick_log_tile_label)
    tile.updateTile()
  }

  override fun onClick() {
    super.onClick()
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("${QUICK_ENTRY_URI}")).apply {
      setPackage(packageName)
      addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_CLEAR_TOP
      )
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val pendingIntent = PendingIntent.getActivity(
        this,
        0,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      startActivityAndCollapse(pendingIntent)
    } else {
      @Suppress("DEPRECATION")
      startActivityAndCollapse(intent)
    }
  }
}
`;
}

const TILE_ICON_XML = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M19,3H5C3.89,3 3,3.9 3,5v14c0,1.1 0.89,2 2,2h14c1.1,0 2,-0.9 2,-2V5C21,3.9 20.1,3 19,3zM19,19H5V5h14V19zM11,7h2v4h4v2h-4v4h-2v-4H7v-2h4V7z" />
</vector>
`;

const LOCALIZED_STRINGS = {
  values: 'New entry',
  'values-pt': 'Novo registro',
  'values-es': 'Nuevo registro',
};

function withQuickSettingsTile(config) {
  const packageName = config.android?.package || 'com.philipe.rcuapp';

  // 1. Register TileService in AndroidManifest.xml
  config = withAndroidManifest(config, (modConfig) => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (!application) return modConfig;

    if (!application.service) {
      application.service = [];
    }

    const serviceName = `.${SERVICE_CLASS_NAME}`;
    const alreadyExists = application.service.some(
      (service) =>
        service.$?.['android:name'] === serviceName ||
        service.$?.['android:name'] === `${packageName}.${SERVICE_CLASS_NAME}`
    );

    if (!alreadyExists) {
      application.service.push({
        $: {
          'android:name': serviceName,
          'android:exported': 'true',
          'android:icon': '@drawable/ic_quick_log_tile',
          'android:label': '@string/quick_log_tile_label',
          'android:permission': 'android.permission.BIND_QUICK_SETTINGS_TILE',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.service.quicksettings.action.QS_TILE',
                },
              },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.service.quicksettings.ACTIVE_TILE',
              'android:value': 'false',
            },
          },
        ],
      });
    }

    return modConfig;
  });

  // 2. Write Kotlin TileService, monochrome icon drawable, and localized strings
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const packagePath = packageName.replace(/\./g, '/');

      // Kotlin source
      const javaDir = path.join(androidRoot, 'app', 'src', 'main', 'java', packagePath);
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(
        path.join(javaDir, `${SERVICE_CLASS_NAME}.kt`),
        getKotlinTileServiceSource(packageName),
        'utf8'
      );

      // Monochrome tile vector icon
      const drawableDir = path.join(androidRoot, 'app', 'src', 'main', 'res', 'drawable');
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.writeFileSync(path.join(drawableDir, 'ic_quick_log_tile.xml'), TILE_ICON_XML, 'utf8');

      // Localized strings (en default, pt, es)
      for (const [folder, label] of Object.entries(LOCALIZED_STRINGS)) {
        const resDir = path.join(androidRoot, 'app', 'src', 'main', 'res', folder);
        fs.mkdirSync(resDir, { recursive: true });
        const xml = `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="quick_log_tile_label">${label}</string>\n</resources>\n`;
        fs.writeFileSync(path.join(resDir, 'quick_log_tile_strings.xml'), xml, 'utf8');
      }

      return modConfig;
    },
  ]);

  return config;
}

module.exports = withQuickSettingsTile;
