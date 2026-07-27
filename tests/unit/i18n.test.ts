import assert from "node:assert/strict"
import { test } from "node:test"
import { negotiateLocale } from "../../lib/i18n/negotiate-locale"
import { t } from "../../lib/i18n/format"
import { isLocale, locales } from "../../lib/i18n/config"
import en from "../../lib/i18n/dictionaries/en"
import zh from "../../lib/i18n/dictionaries/zh"

test("negotiateLocale prefers Chinese when Accept-Language ranks zh first", () => {
  assert.equal(negotiateLocale("zh-CN,zh;q=0.9,en;q=0.8"), "zh")
  assert.equal(negotiateLocale("en-US,en;q=0.9"), "en")
  assert.equal(negotiateLocale(null), "en")
  assert.equal(negotiateLocale("fr-FR,fr;q=0.9"), "en")
})

test("isLocale only accepts supported codes", () => {
  assert.equal(isLocale("en"), true)
  assert.equal(isLocale("zh"), true)
  assert.equal(isLocale("ja"), false)
  assert.deepEqual([...locales], ["en", "zh"])
})

test("t replaces placeholders", () => {
  assert.equal(t("Select {name}", { name: "Pro" }), "Select Pro")
  assert.equal(t("加入候补 — {name}", { name: "Pro" }), "加入候补 — Pro")
})

test("zh dictionary mirrors en key structure for core sections", () => {
  assert.equal(typeof zh.landing.heroTitleHighlight, "string")
  assert.equal(zh.landing.steps.length, en.landing.steps.length)
  assert.equal(zh.landing.faqs.length, en.landing.faqs.length)
  assert.equal(zh.landing.trustCards.length, en.landing.trustCards.length)
  assert.ok(zh.meta.title.includes("MergeEcho"))
  assert.ok(zh.common.signIn.length > 0)
  assert.ok(zh.pricing.plans.pro.highlights.length > 0)
  assert.ok(zh.dashboard.title.length > 0)
  assert.ok(zh.project.overview.length > 0)
  assert.ok(zh.legal.privacyTitle.length > 0)
  assert.ok(zh.changelog.share.length > 0)
  assert.ok(zh.draftEditor.saveDraft.length > 0)
  assert.equal(Object.keys(zh.project.activity).length, Object.keys(en.project.activity).length)
})
