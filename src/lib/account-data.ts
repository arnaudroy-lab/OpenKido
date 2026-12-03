import "server-only";
import { db } from "@/lib/db";

/** Application desktop : une seule personne utilise la base locale, on la vide à la déconnexion. */
async function clearAllLocalData(): Promise<void> {
  await Promise.all([
    db.userPref.deleteMany(),
    db.repoScan.deleteMany(),
    db.repoQuality.deleteMany(),
    db.scanHistory.deleteMany(),
    db.repoAudit.deleteMany(),
    db.domain.deleteMany(),
  ]);
}

/**
 * Préférences du compte retiré. Sur le bureau, les scans sont partagés entre les comptes
 * locaux : on ne vide la base que lorsque plus aucun compte ne reste.
 */
export async function clearAccountLocalData(logins: string[], wipeAll: boolean): Promise<void> {
  if (process.env.OPENKIDO_DESKTOP === "1") {
    if (wipeAll) await clearAllLocalData();
    return;
  }
  if (logins.length === 0) return;
  await db.userPref.deleteMany({ where: { githubLogin: { in: logins } } });
}
