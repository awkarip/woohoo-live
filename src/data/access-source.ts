import type { Login, MemberInput, NewLogin } from "@/domain/access";
import type { SaveResult } from "./source";
import type { Viewer } from "./viewer";

/** Akun login tim dan host. Hanya untuk owner. */
export interface AccessSource {
  listLogins(viewer: Viewer): Promise<Login[]>;
  createLogin(viewer: Viewer, input: NewLogin): Promise<SaveResult>;
  /** Owner tidak bisa mengubah dirinya sendiri, supaya agensi selalu punya owner. */
  saveMember(viewer: Viewer, id: string, input: MemberInput): Promise<SaveResult>;
  saveHostLogin(viewer: Viewer, id: string, status: Login["status"]): Promise<SaveResult>;
}
