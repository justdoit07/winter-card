'use strict';

// The URL fragment is generated separately from the public site. Never log it or store the passphrase.
const Envelope = (() => {
  const utf8 = new TextEncoder();
  const magic = utf8.encode('FROST02');
  const read32 = value => /^[A-Za-z0-9_-]{32}$/.test(value);
  function ticketFrom(hash) {
    const value = new URLSearchParams(hash.replace(/^#/,'')).get('gift');
    return value && read32(value) ? value : '';
  }
  async function keyFor(phrase, ticket, salt) {
    if (!read32(ticket) || !phrase.trim()) throw Error('missing');
    const material = utf8.encode(ticket+'\0'+phrase.normalize('NFC').trim().replace(/\s+/gu,' '));
    const input = await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveKey']);
    material.fill(0);
    return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},
      input,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  function base64(bytes) {
    const parts = [];
    for (let i=0;i<bytes.length;i+=24576) parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return parts.join('');
  }
  function unpack(encoded) {
    const binary = atob(encoded.trim());
    const packet = new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++) packet[i]=binary.charCodeAt(i);
    if(packet.length<52 || !magic.every((b,i)=>packet[i]===b)) throw Error('packet');
    return packet;
  }
  function isPdf(bytes) {
    return bytes.length>=5 && new TextDecoder().decode(bytes.subarray(0,5))==='%PDF-';
  }
  async function seal(phrase, ticket, pdf=null) {
    if(pdf && !isPdf(pdf)) throw Error('pdf');
    const salt=crypto.getRandomValues(new Uint8Array(16));
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const key=await keyFor(phrase,ticket,salt);
    const clear=new Uint8Array(pdf ? pdf.length+1 : 1);
    if(pdf) { clear[0]=1; clear.set(pdf,1); }
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:magic},key,clear);
    clear.fill(0);
    const packet = new Uint8Array(35+encrypted.byteLength);
    packet.set(magic);
    packet.set(salt,7);
    packet.set(iv,23);
    packet.set(new Uint8Array(encrypted),35);
    return base64(packet);
  }
  async function open(phrase, ticket, packet) {
    const key=await keyFor(phrase,ticket,packet.subarray(7,23));
    const clear=new Uint8Array(await crypto.subtle.decrypt(
      {name:'AES-GCM',iv:packet.subarray(23,35),additionalData:magic},key,packet.subarray(35)));
    if(clear[0]===0 && clear.length===1) return null;
    if(clear[0]!==1 || !isPdf(clear.subarray(1))) throw Error('format');
    return clear.subarray(1);
  }
  return {open,seal,unpack,ticketFrom,isPdf};
})();
