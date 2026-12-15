# Changelog

[Roll Table Importer](https://foundryvtt.com/packages/roll-table-importer)

## [3.0.0](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-12-14)

* Fixed pasted tables starting with a die (such as `d12`) using the number of results for the formula instead of the stated die.
* Fixed pasted tables failing to import when a result wrapped onto a second line. The extra line is now joined to the result above it.
* Fixed collections losing `d100` and other dice from their tables.
* Fixed CSV lines without a `|` creating a broken table. They are now joined to the result above.
* Fixed descriptions starting with a space when a range was on its own line.
* Table names keep their capitals (`NPC Names` no longer becomes `Npc Names`), and names from Foundry server files decode characters such as apostrophes.
* The `Folder Depth` setting now works. Deep directories no longer stop an import partway through; tables go into the deepest folder allowed.
* One file that fails no longer stops the rest of a directory or multi-file import. The summary shows how many tables were imported and how many files failed or were skipped.
* Pasting a table now shows a confirmation.
* Clicking `Import` with nothing pasted or selected now shows a warning instead of closing the dialog.
* Clicking `Import` twice no longer imports every table twice.
* Clicking `Import Tables` while the dialog is open brings it to the front instead of opening a second copy.
* Changing the `Table Importer` setting now prompts for a reload.
* All text in the dialog, settings and notifications can now be translated.
* Removed the module's use of jQuery.
* Development: added a test runner, updated the Foundry type definitions to v13, and releases now require the type check and tests to pass.

## [2.0.3](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-12-09)

* Several [parsing fixes](https://github.com/jendave/roll-table-importer/pull/7) by cyface including [Dungeon Crawl Classics](https://foundryvtt.com/packages/dcc) open-ended tables.

## [2.0.2](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-07-29)

* Fixed ([Issue #5 - File import names table after filename instead of first line](https://github.com/jendave/roll-table-importer/issues/5)).
* More cleanups of the build process.

## [2.0.1](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-07-03)

* Updated build process.

## [2.0.0](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-05-07)

* Major revamp of module.
  * [Add support for v13+ `name` and `description` fields](https://github.com/jendave/roll-table-importer/issues/1).
  * [Add support for importing multiple tables at one time](https://github.com/jendave/roll-table-importer/issues/2).
  * [Fix support for simple JSON files](https://github.com/jendave/roll-table-importer/issues/3).
  * [Resolve conflict with Smalltime module](https://github.com/jendave/roll-table-importer/issues/4).
  * Update to ApplicationV2.

## [1.1.4](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-04-26)

* Fixed deprecation warning.

## [1.1.3](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-04-24)

* Fixed warnings when Foundry loads.

## [1.1.2](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2026-02-26)

* Verified for Foundry v14.

## [1.1.1](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2025-11-20)

* Fixed Description field for imported tables.

## [1.1.0](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2025-11-19)

* Minimum version is Foundry v13.

## [1.0.1](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2025-06-10)

* Support for v13.

### WARNING - Roll Table Compatibility

* When Roll Tables are put into Compendiums -
  * Roll tables created/edited on v13 *are not* compatible with v12.
  * Roll tables created/edited on v12 are compatible with v13.

## [1.0.0](https://github.com/jendave/roll-table-importer/blob/main/CHANGELOG.md) (2025-06-02)

* Initial release.
