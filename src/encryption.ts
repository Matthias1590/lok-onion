import { createHmac } from 'crypto';

function base64urlEncode(str: string) {
  return Buffer.from(str)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, ""); // remove padding
}

function base64urlDecode(str: string) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  // add padding
  while (str.length % 4) str += "=";
  return Buffer.from(str, "base64").toString();
}

export class EncryptionManager {
    private readonly secret: string;

    constructor(secret: string) {
        this.secret = secret;
    }

    private getHmac(data: string): string {
        return createHmac('sha256', this.secret)
            .update(data)
            .digest('hex');
    }

    signString(data: string): string {
        const dataString = base64urlEncode(data);
        return `${dataString}.${this.getHmac(dataString)}`;
    }

    verifyString(signedData: string): string | null {
        const [dataString, signature] = signedData.split('.');
        if (!dataString || !signature) return null;
        const expectedSignature = this.getHmac(dataString);
        return signature === expectedSignature ? base64urlDecode(dataString) : null;
    }

    signObject<T extends object>(data: T): string {
        return this.signString(JSON.stringify(data));
    }

    verifyObject<T extends object>(signedData: string): T | null {
        const dataString = this.verifyString(signedData);
        return dataString ? JSON.parse(dataString) : null;
    }
}
