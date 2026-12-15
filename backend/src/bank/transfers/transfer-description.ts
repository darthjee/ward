import { DESCRIPTION_MAX_LENGTH } from '../dto/field-validators.js';

/** The descriptions of the two transactions of a transfer. */
export interface TransferDescriptions {
  source: string;
  destination: string;
}

/**
 * @param {string} prefix - The fixed text.
 * @param {string} name - The other account's name.
 * @returns {string} Prefix and name, the name cut (by code points, like
 *   `@MaxCodePoints`) so the whole text fits the 255-character column.
 */
function prefixed(prefix: string, name: string): string {
  return `${prefix}${[...name].slice(0, DESCRIPTION_MAX_LENGTH - [...prefix].length).join('')}`;
}

/**
 * The default descriptions of a transfer sent without one.
 * @param {string} sourceName - The source account's name.
 * @param {string} destinationName - The destination account's name.
 * @returns {TransferDescriptions} `"Transfer to <destination>"` for the source
 *   row and `"Transfer from <source>"` for the destination row.
 */
export function transferDescriptions(sourceName: string, destinationName: string): TransferDescriptions {
  return {
    source: prefixed('Transfer to ', destinationName),
    destination: prefixed('Transfer from ', sourceName),
  };
}
