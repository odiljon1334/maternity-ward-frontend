import assert from "node:assert/strict";
import test from "node:test";
import { toCyrillic } from "../lib/i18n/translit";

test("inglizcha atamalar kirillga o'girilmaydi", () => {
  assert.equal(toCyrillic("Live xarita"), "Live харита");
  assert.equal(toCyrillic("Real-time keldi/ketdi"), "Real-time келди/кетди");
  assert.equal(toCyrillic("Email manzil"), "Email манзил");
});

test("atama qo'shimcha bilan qoladi, so'z ichida esa ushlanmaydi", () => {
  assert.equal(toCyrillic("GPSdan tanlash"), "GPSдан танлаш");
  assert.equal(toCyrillic("emailga yuborildi"), "emailга юборилди");
  assert.equal(toCyrillic("oliva"), "олива");
});
