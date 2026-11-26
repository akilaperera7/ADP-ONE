/** Whole-document writes must opt in to the schema that knows the new fields.
 * Work must enforce this on both routes before parsing or performing a write.
 * This is a compatibility precondition, not authentication or revision control.
 */
export const DOCUMENT_WRITE_VERSION='2';
export const DOCUMENT_WRITE_VERSION_HEADER='X-ADP-Document-Version';
export const DOCUMENT_WRITE_HEADERS={'Content-Type':'application/json',[DOCUMENT_WRITE_VERSION_HEADER]:DOCUMENT_WRITE_VERSION};
export const documentVersionError={error:'Update ADP One before saving. Your existing records have not been changed.',code:'DOCUMENT_VERSION_REQUIRED',requiredVersion:DOCUMENT_WRITE_VERSION} as const;
export function supportsDocumentWrite(headers:Pick<Headers,'get'>){return headers.get(DOCUMENT_WRITE_VERSION_HEADER)===DOCUMENT_WRITE_VERSION;}
