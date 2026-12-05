import * as TileModule from '../../../components/ui/Tile';

/**
 * `Tile.tsx` names its component after a type-only tile import, so a default
 * import resolves to the type under `verbatimModuleSyntax`. Re-exporting the
 * namespace member keeps the component value while the UI module stays as is.
 */
const TileView = TileModule.default;

export { TileView };
