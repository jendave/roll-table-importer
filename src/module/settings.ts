import CONSTANTS from './constants';
import { i18nKey } from './i18n';

export interface ClientSettingsReader {
  get<T>(scope: string, key: string): T;
}

export class Config {
  folderDepth = 3;
  tableImporter = true;

  static keys = {
    folderDepth: 'folderDepth',
    tableImporter: 'tableImporter',
  };

  public load(s: ClientSettingsReader): Config {
    this.folderDepth = this.getSetting(s, Config.keys.folderDepth);
    this.tableImporter = this.getSetting(s, Config.keys.tableImporter);

    return this;
  }

  /**
   * Helper method to quickly construct Settings from game.settings
   */
  static _load(): Config {
    return new Config().load((game as Game).settings as ClientSettingsReader);
  }

  private getSetting<T>(settings: ClientSettingsReader, key: string) {
    return settings.get<T>(CONSTANTS.module.name, key);
  }
}

export function registerSettings(): void {
  (game as Game)?.settings?.register(CONSTANTS.module.name, 'folderDepth', {
    // Translation keys, not text: translations load after `init`, and Foundry localizes these when drawn.
    name: i18nKey('Settings.FolderDepth.Name'),
    hint: i18nKey('Settings.FolderDepth.Hint'),
    scope: 'world',
    config: true,
    type: Number,
    default: CONST.FOLDER_MAX_DEPTH,
  });
  (game as Game)?.settings?.register(CONSTANTS.module.name, 'tableImporter', {
    name: i18nKey('Settings.TableImporter.Name'),
    hint: i18nKey('Settings.TableImporter.Hint'),
    scope: 'world',
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true,
  });
}
