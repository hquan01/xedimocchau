export const STATIC_BANK_INFO = {
  bankName: "MB Bank (Ngân hàng TMCP Quân Đội)",
  bankShortName: "MB Bank",
  bankBin: "970422",
  accountHolder: "TRAN HONG QUAN",
  accountNumber: "567866663456",
  staticQrPath: "/assets/mb-bank-qr-static.png",
  supportZaloPhone: "0971050324",
  supportZaloUrl: "https://zalo.me/0971050324",
} as const;

function tlv(id: string, value: string): string {
  const len = String(new TextEncoder().encode(value).length).padStart(2, "0");
  return `${id}${len}${value}`;
}

export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Generates an EMVCo / NAPAS QRIBFTTA static VietQR string (Point of Initiation Method = "11",
 * NO hardcoded amount, NO dynamic transfer note).
 */
export function buildStaticVietQrPayload(
  bankBin: string = STATIC_BANK_INFO.bankBin,
  accountNumber: string = STATIC_BANK_INFO.accountNumber
): string {
  const beneficiaryInfo = tlv("00", bankBin) + tlv("01", accountNumber);
  const merchantAccountInfo =
    tlv("00", "A000000727") +
    tlv("01", beneficiaryInfo) +
    tlv("02", "QRIBFTTA");

  const payloadWithoutCrc =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "11") + // 11 = Static QR
    tlv("38", merchantAccountInfo) +
    tlv("53", "704") + // VND
    tlv("58", "VN") +
    "6304";

  return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
}
