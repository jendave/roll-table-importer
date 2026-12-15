// fvtt-types requires every module setting to be declared here so that
// game.settings.register/get are type-checked and return the right type.
declare global {
  interface SettingConfig {
    'roll-table-importer.folderDepth': number;
    'roll-table-importer.tableImporter': boolean;
  }
}

export {};
