import test from "node:test";
import assert from "node:assert/strict";
import { variationForStyle } from "../src/styles/variations.js";
import { styleService } from "../src/styles/styleService.js";

test("wildcard prompts have style-specific scenes and keep identities", () => {
  const ids = ["viking", "k-pop", "astronaut"];
  const wildcardPrompts = ids.map((id) => variationForStyle(id, 2));
  assert.equal(new Set(wildcardPrompts).size, ids.length);
  for (const [index, id] of ids.entries()) {
    assert.match(wildcardPrompts[index], /WILD CARD ART DIRECTION/);
    assert.match(wildcardPrompts[index], /Keep every person/);
    const style = styleService.getStyleById(id);
    assert.ok(style);
    const complete = styleService.buildPrompt(style, wildcardPrompts[index]);
    assert.match(complete, /Identity lock/);
    assert.match(complete, /Count every person/);
  }
  assert.doesNotMatch(variationForStyle("viking", 0), /WILD CARD ART DIRECTION/);
  assert.doesNotMatch(variationForStyle("viking", 1), /WILD CARD ART DIRECTION/);
});

test("snow globe keeps the same composition and source clothing in every variation", () => {
  const style = styleService.getStyleById("snow-globe");
  assert.ok(style);
  for (let index = 0; index < 3; index += 1) {
    const prompt = styleService.buildPrompt(style, variationForStyle(style.id, index));
    assert.match(prompt, /exactly one transparent snow globe/);
    assert.match(prompt, /visible clothing and approximate pose/);
    assert.match(prompt, /glass rim and wooden base visible/);
    assert.doesNotMatch(variationForStyle(style.id, index), /WILD CARD ART DIRECTION/);
  }
});

test("snow globe prompt preserves the existing Coca-Cola plaque without conflicting brand bans", () => {
  const style = styleService.getStyleById("snow-globe");
  assert.ok(style);
  const prompt = styleService.buildPrompt(style, variationForStyle(style.id, 0));
  assert.match(prompt, /white Coca-Cola script/);
  assert.doesNotMatch(prompt, /No logos\.|Do not add branding\.|Change clothing, accessories|Edit the clothes/);
});

test("snow globe prompt keeps the background continuous through the transparent glass", () => {
  const style = styleService.getStyleById("snow-globe");
  assert.ok(style);
  const prompt = styleService.buildPrompt(style, variationForStyle(style.id, 0));
  assert.match(prompt, /same background features behind the glass/);
  assert.match(prompt, /continuous with the scenery immediately outside the globe/);
  assert.match(prompt, /subtle glass refraction and reflections/);
  assert.match(prompt, /Do not invent a separate scene inside the globe/);
  assert.match(prompt, /Only the people, foreground snow and sparse falling snow are inside the glass/);
  assert.match(prompt, /no extra forest, mountains, aurora sky or miniature landscape inside the globe/);
});
