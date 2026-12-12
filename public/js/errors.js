// ============================================================
// ERRORS — tipe error khusus aplikasi
// ============================================================

export class VipConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'VipConfigError';
    this.isConfig = true;
  }
}
