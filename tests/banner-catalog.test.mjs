import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_BANNERS } from '../src/data/initialCatalog.ts';

test('the WhatsApp guide has one active entry for both carousels', () => {
  const guides = INITIAL_BANNERS.filter((banner) => banner.theme === 'whatsapp_steps');
  assert.equal(guides.length, 1);
  assert.equal(guides[0].id, 'banner-hero-whatsapp-steps');
  assert.equal(guides[0].slot, 'hero_carousel');
  assert.equal(guides[0].active, true);
  assert.equal(guides[0].repeatInBottomSlider, true);
});
