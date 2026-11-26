/** Candidate shared route statements. Work owns the route merge. An absent row
 * may only be created at client revision 0; subsequent saves are UPDATE CAS.
 * Keep owner scope and the authoritative revision column on every read. */
export const COURSE_INSERT_SQL='INSERT INTO course_documents(owner_id,subject,value,revision) VALUES(?,?,?,1) ON CONFLICT(owner_id,subject) DO NOTHING';
export const COURSE_UPDATE_SQL='UPDATE course_documents SET value=?,revision=? WHERE owner_id=? AND subject=? AND revision=?';
export const FINANCE_INSERT_SQL='INSERT INTO finance_documents(owner_id,value,revision,updated_at) VALUES(?,?,1,?) ON CONFLICT(owner_id) DO NOTHING';
export const FINANCE_UPDATE_SQL='UPDATE finance_documents SET value=?,revision=?,updated_at=? WHERE owner_id=? AND revision=?';
