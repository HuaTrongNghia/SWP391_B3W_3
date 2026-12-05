import type { Registration } from '../../api/managerApi';
import type { DocType } from './attachmentApi';

export type SavedDoc = Registration['attachments'][number];

const NAME_OF: Record<DocType, RegExp> = { OWNERSHIP: /sở hữu/i, OTHER: /sức khỏe/i };

export const savedDoc = (reg: Registration | undefined, docType: DocType): SavedDoc | undefined =>
  reg?.attachments.find((a) => (a.docType ? a.docType === docType : !a.beId && NAME_OF[docType].test(a.name)));
