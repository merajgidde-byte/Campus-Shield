import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LOCAL_PRESETS } from '../src/data/presets.ts';
import { SCAM_DNA_TECHNIQUES } from '../shared/types.ts';
import { splitMessageIntoSegments } from '../src/lib/apiClient.ts';
import { computeScrollTargetTop } from '../src/lib/scroll.ts';
import { DEFAULT_WEBSITE_URL, getWebsiteUrl } from '../src/lib/siteUrl.ts';

const ALLOWED_TECHNIQUES = new Set<string>(SCAM_DNA_TECHNIQUES);

describe('Local Indian Demo Presets (Zero Network Calls)', () => {
  it('provides all four required presets with strictly local deterministic data and zero fetch calls', () => {
    const originalFetch = globalThis.fetch;
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error('Presets must never invoke fetch');
    }) as typeof fetch;

    try {
      assert.equal(LOCAL_PRESETS.length, 4);
      const ids = LOCAL_PRESETS.map((p) => p.id);
      assert.deepEqual(ids, [
        'bank-kyc-scam',
        'fake-internship-offer',
        'fake-campus-fee-alert',
        'legitimate-bank-otp',
      ]);

      for (const preset of LOCAL_PRESETS) {
        assert.equal(preset.analysis.source, 'preset_local');
        assert.equal(preset.analysis.sender, preset.sender);
        assert.equal(preset.analysis.message, preset.message);
        assert.ok(preset.analysis.riskScore >= 0 && preset.analysis.riskScore <= 100);
        assert.ok(Number.isInteger(preset.analysis.riskScore));

        // Every highlighted phrase must be an exact substring of the message
        for (const phrase of preset.analysis.highlightedPhrases) {
          assert.ok(
            preset.message.includes(phrase),
            `Preset ${preset.id} highlighted phrase "${phrase}" is not an exact substring`,
          );
        }

        // Every Scam DNA item must use an allowed label and exact supporting substring
        for (const dna of preset.analysis.scamDna) {
          assert.ok(
            ALLOWED_TECHNIQUES.has(dna.technique),
            `Preset ${preset.id} uses disallowed technique "${dna.technique}"`,
          );
          assert.ok(
            preset.message.includes(dna.supportingText),
            `Preset ${preset.id} Scam DNA quote "${dna.supportingText}" is not an exact substring`,
          );
        }
      }

      // Legitimate Bank OTP preset has no URLs and no Scam DNA techniques
      const otpPreset = LOCAL_PRESETS.find((p) => p.id === 'legitimate-bank-otp')!;
      assert.equal(otpPreset.analysis.riskLevel, 'Low Risk');
      assert.equal(otpPreset.analysis.urlIntelligence.length, 0);
      assert.equal(otpPreset.analysis.scamDna.length, 0);
      assert.ok(otpPreset.message.includes('Do not share OTP with anyone.'));

      assert.equal(fetchCalls, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('safely splits highlighted segments without losing characters or allowing HTML injection', () => {
    const raw = 'URGENT: <script>alert(1)</script> Update immediately at http://bit.ly/sbi-kyc99';
    const segments = splitMessageIntoSegments(raw, [
      'URGENT',
      'Update immediately',
      'non-existent-phrase',
    ]);

    const reconstructed = segments.map((s) => s.text).join('');
    assert.equal(reconstructed, raw);
    const highlighted = segments.filter((s) => s.highlighted).map((s) => s.text);
    assert.deepEqual(highlighted, ['URGENT', 'Update immediately']);
  });

  it('computes non-overlapping sticky-header scroll targets across mobile widths (360px, 390px, 430px) and desktop', () => {
    const scenarios = [
      { label: 'mobile-360px', headerHeight: 74, currentScrollY: 220, elementTop: 640 },
      { label: 'mobile-390px', headerHeight: 74, currentScrollY: 180, elementTop: 590 },
      { label: 'mobile-430px', headerHeight: 74, currentScrollY: 0, elementTop: 710 },
      { label: 'desktop', headerHeight: 86, currentScrollY: 140, elementTop: 520 },
    ];

    for (const s of scenarios) {
      const targetScrollY = computeScrollTargetTop({
        elementTopInViewport: s.elementTop,
        currentScrollY: s.currentScrollY,
        stickyHeaderHeight: s.headerHeight,
        extraGapPx: 16,
      });
      const elementDocumentTop = s.elementTop + s.currentScrollY;
      const renderedViewportTopAfterScroll = elementDocumentTop - targetScrollY;
      assert.ok(
        renderedViewportTopAfterScroll >= s.headerHeight + 16,
        `${s.label}: expected top >= ${s.headerHeight + 16}px, got ${renderedViewportTopAfterScroll}px`,
      );
    }

    // Clamps cleanly to 0 when element is near top of document
    assert.equal(
      computeScrollTargetTop({
        elementTopInViewport: 40,
        currentScrollY: 0,
        stickyHeaderHeight: 74,
      }),
      0,
    );

    // Verify CSS scroll-padding-top and results/section scroll-margin-top safeguards exist
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    assert.ok(indexCss.includes('scroll-padding-top:'));

    const reportTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/AnalysisReport.tsx'),
      'utf8',
    );
    const reportScrollMtMatches = reportTsx.match(/scroll-mt-24/g) ?? [];
    assert.ok(reportScrollMtMatches.length >= 5, 'All 5 report sections should define scroll-mt-24');

    const analyzerTsx = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SmsAnalyzerView.tsx'),
      'utf8',
    );
    assert.ok(analyzerTsx.includes('id="analysis-results"'));
    assert.ok(analyzerTsx.includes('scrollElementBelowStickyHeader'));
  });

  it('resolves the public website URL for QR codes and removes the Android app version', () => {
    assert.equal(
      getWebsiteUrl({ currentOrigin: 'http://localhost:3000', configuredUrl: '' }),
      DEFAULT_WEBSITE_URL,
    );
    assert.equal(
      getWebsiteUrl({
        currentOrigin: 'https://ais-dev-example.asia-southeast1.run.app',
        configuredUrl: '',
      }),
      DEFAULT_WEBSITE_URL,
    );
    assert.equal(
      getWebsiteUrl({
        currentOrigin: 'https://campus-shield-tau.vercel.app',
        configuredUrl: '',
      }),
      'https://campus-shield-tau.vercel.app',
    );
    assert.equal(
      getWebsiteUrl({
        currentOrigin: 'https://custom.campusshield.in',
        configuredUrl: '',
      }),
      'https://custom.campusshield.in',
    );
    assert.equal(
      getWebsiteUrl({
        currentOrigin: 'http://localhost:3000',
        configuredUrl: 'https://campus-shield-tau.vercel.app/mobile-web',
      }),
      'https://campus-shield-tau.vercel.app',
    );
    assert.equal(
      getWebsiteUrl({
        currentOrigin: 'http://localhost:3000',
        configuredUrl: 'http://insecure.example.com',
      }),
      DEFAULT_WEBSITE_URL,
    );

    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'src/components/GetTheAppView.tsx')),
      false,
    );
    assert.equal(
      fs.existsSync(path.resolve(process.cwd(), 'src/components/MobileWebView.tsx')),
      true,
    );
  });
});
