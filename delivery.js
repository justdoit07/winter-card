'use strict';

// Only the random QR fragment opens this package. The PDF uses its own key and passphrase.
const Delivery = (() => {
  const utf8 = new TextEncoder();
  async function open(ticket,buffer) {
    const data = new Uint8Array(buffer);
    if (data.length < 48) throw Error('truncated');
    const source = await crypto.subtle.importKey('raw',utf8.encode(ticket),'HKDF',false,['deriveKey']);
    const key = await crypto.subtle.deriveKey({
      name:'HKDF',hash:'SHA-256',salt:data.subarray(0,16),info:utf8.encode('winter-card:letter:v3')
    },source,{name:'AES-GCM',length:256},false,['decrypt']);
    const plain = await crypto.subtle.decrypt(
      {name:'AES-GCM',iv:data.subarray(16,28)},key,data.subarray(28)
    );
    const length = new DataView(plain).getUint32(0);
    if (!length || 4 + length >= plain.byteLength) throw Error('format');
    const template = new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(plain,4,length));
    const piano = new Uint8Array(plain,4+length);
    return {template,piano};
  }
  return {open};
})();
