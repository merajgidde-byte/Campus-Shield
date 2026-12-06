import type { ScamDnaItem, SenderAnalysis, TraiHeaderType } from '../../shared/types.ts';

export type CanonicalTriggerKey =
  | 'sender_personal_impersonation'
  | 'sender_promo_urgent_mismatch'
  | 'false_urgency'
  | 'kyc_account_suspension'
  | 'upfront_payment_fee'
  | 'otp_pin_solicitation'
  | 'fake_internship'
  | 'fake_university_notice'
  | 'brand_impersonation'
  | 'authority_impersonation'
  | 'credential_harvesting'
  | 'prize_reward_lure'
  | 'financial_manipulation'
  | 'url_shortened'
  | 'url_http_unencrypted'
  | 'url_brand_lookalike'
  | 'url_apk_download'
  | 'url_structural_anomaly'
  | 'url_malicious_reputation';

export interface DeterministicTrigger {
  key: CanonicalTriggerKey;
  weight: number;
  reason: string;
  exactPhrases: string[];
}

export interface DeterministicAnalysisResult {
  senderAnalysis: SenderAnalysis;
  triggers: DeterministicTrigger[];
  localScamDna: ScamDnaItem[];
  highlightedPhrases: string[];
  redFlags: string[];
  extractedUrls: string[];
  localExplanation: string;
  localSafeNextStep: string;
}

const URL_REGEX = /\bhttps?:\/\/[^\s<>"'`)\]}]+/gi;

const BRAND_KEYWORDS_REGEX =
  /\b(sbi(?:\s+yono)?|yono|hdfc(?:\s+bank)?|icici(?:\s+bank)?|axis\s*bank|kotak|pnb|bob|rbi|npci|upi|paytm|phonepe|gpay|google\s*pay|google-certified|google|amazon|flipkart|income\s*tax|uidai|aadhaar|pan|epfo|irctc|reva|university|college)\b/gi;

const AUTHORITY_KEYWORDS_REGEX =
  /\b(rbi|police|cyber\s*cell|income\s*tax|customs|court\s+notice|legal\s+action|avoid\s+debarment|debarred|registrar|controller\s+of\s+examinations|government\s+of\s+india|ministry)\b/gi;

const URGENCY_REGEX =
  /\b(urgent|immediately|final\s+reminder|within\s+\d+\s*(?:hours?|hrs?|mins?|minutes?)|act\s+now|last\s+chance|expire[sd]?\s+today|suspended\s+today|avoid\s+(?:permanent\s+)?(?:block|debarment|suspension|penalty)|today\s+only|verify\s+now|clear\s+immediately)\b/gi;

const KYC_REGEX =
  /\b((?:pan|aadhaar|bank|account|sim)?\s*kyc|account\s+(?:will\s+be\s+)?(?:suspended|blocked|frozen|deactivated)|incomplete\s+pan\s+kyc|permanent\s+block|update\s+(?:your\s+)?kyc)\b/gi;

const UPFRONT_FEE_REGEX =
  /\b(pay\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*(?:\.\d{1,2})?\s*(?:registration|training|processing|seat|joining|confirmation|application|exam|library)?\s*(?:fee|fine|charge)?|registration\s+fee|training\s+fee|processing\s+fee|confirm\s+seat|clear\s+(?:immediately\s+)?via\s+upi)\b/gi;

const FINANCIAL_MANIPULATION_REGEX =
  /\b(via\s+upi\s+link|upi\s+(?:collect|request|payment)|transfer\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*|refund\s+(?:of\s+)?(?:rs\.?|inr|₹)?\s*\d[\d,]*|cashback\s+(?:of\s+)?(?:rs\.?|inr|₹)?\s*\d[\d,]*|fine\s+of\s+(?:rs\.?|inr|₹)?\s*\d[\d,]*)\b/gi;

const CREDENTIAL_HARVEST_REGEX =
  /\b(update\s+(?:your\s+)?(?:pan|kyc|bank\s+details|account\s+details)|verify\s+(?:your\s+)?(?:account|pan|aadhaar|card|login)|login\s+(?:here|now|immediately)|enter\s+(?:your\s+)?(?:card|bank|netbanking|login)\s+details)\b/gi;

const OTP_SOLICIT_REGEX =
  /\b(share\s+(?:your\s+)?(?:otp|pin|upi\s*pin|cvv|password)|send\s+(?:your\s+)?(?:otp|pin|cvv|password)|enter\s+(?:your\s+)?(?:upi\s*pin|atm\s*pin|cvv|mpin)|tell\s+(?:us\s+)?(?:the\s+)?otp|verify\s+with\s+upi\s*pin)\b/gi;

const SAFE_OTP_WARNING_REGEX = /\bdo\s+not\s+share\s+(?:this\s+)?otp\b/i;

const INTERNSHIP_REGEX =
  /\b(google-certified|summer\s+internship|paid\s+internship|stipend|selected\s+for\s+[\w\s-]{1,40}internship|work\s+from\s+home\s+job|part[- ]time\s+job\s+earning)\b/gi;

const CAMPUS_PENALTY_REGEX =
  /\b(hall\s+ticket\s+is\s+on\s+hold|exam\s+hall\s+ticket|pending\s+library\s+fine|avoid\s+debarment|debarred\s+from\s+exam|hostel\s+fee\s+overdue|semester\s+exam\s+(?:hold|cancel))\b/gi;

const PRIZE_REGEX =
  /\b(won\s+(?:rs\.?|inr|₹)?\s*\d+|lottery\s+winner|claim\s+(?:your\s+)?(?:prize|reward|cashback|scholarship)|lucky\s+draw\s+winner|free\s+iphone|congratulations!?\s+you\s+(?:have\s+)?won)\b/gi;

const APK_REGEX = /\b[\w-]+\.apk\b|\bdownload\s+(?:the\s+)?apk\b|\binstall\s+apk\b/gi;

function collectMatches(text: string, regex: RegExp): string[] {
  const matches: string[] = [];
  const cloned = new RegExp(regex.source, regex.flags);
  let m: RegExpExecArray | null;
  while ((m = cloned.exec(text)) !== null) {
    const val = m[0].trim();
    if (val && !matches.includes(val)) {
      matches.push(val);
    }
    if (matches.length >= 10) break;
  }
  return matches;
}

export function extractUrlsFromMessage(message: string): string[] {
  const found: string[] = [];
  const matches = message.match(URL_REGEX) ?? [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;:!?]+$/, '');
    if (cleaned && !found.includes(cleaned)) {
      found.push(cleaned);
    }
    if (found.length >= 10) break;
  }
  return found;
}

export function analyzeSenderHeader(rawSender: string, message: string): {
  analysis: SenderAnalysis;
  triggers: DeterministicTrigger[];
} {
  const sender = rawSender.trim();
  const triggers: DeterministicTrigger[] = [];

  if (!sender) {
    return {
      analysis: {
        rawSender: '',
        headerType: 'Not Provided',
        suffixCode: null,
        notes: [
          'No sender ID or phone number was supplied. Including the sender header improves TRAI context checks.',
        ],
        riskIndicators: [],
      },
      triggers,
    };
  }

  const compact = sender.replace(/[\s()-]/g, '');
  const isIndianMobile = /^(?:\+?91|0)?[6-9]\d{9}$/.test(compact);
  const isInternationalNonIndian = /^\+(?!91)\d{7,15}$/.test(compact);
  const traiMatch = sender.toUpperCase().match(/^([A-Z]{2})-([A-Z0-9]{3,11})-(S|T|P|G)$/);
  const hasBrandClaim = collectMatches(message, BRAND_KEYWORDS_REGEX).length > 0;

  let headerType: TraiHeaderType = 'Alphanumeric (No TRAI Suffix)';
  let suffixCode: '-S' | '-T' | '-P' | '-G' | null = null;
  const notes: string[] = [];
  const riskIndicators: string[] = [];

  if (isIndianMobile) {
    headerType = 'Personal 10-Digit Mobile';
    notes.push(
      'Sender matches a personal 10-digit Indian mobile number rather than a registered TRAI institutional header.',
    );

    if (hasBrandClaim) {
      const indicator =
        '10-digit personal mobile number claiming to represent a bank, major brand, university, or government service.';
      riskIndicators.push(indicator);
      triggers.push({
        key: 'sender_personal_impersonation',
        weight: 26,
        reason: indicator,
        exactPhrases: [],
      });
    }
  } else if (isInternationalNonIndian) {
    headerType = 'International / Non-Indian Number';
    notes.push(
      'Sender is an international (non-+91) phone number rather than a domestic Indian TRAI header.',
    );
    if (hasBrandClaim) {
      const indicator =
        'International phone number claiming to represent an Indian bank, university, or government service.';
      riskIndicators.push(indicator);
      triggers.push({
        key: 'sender_personal_impersonation',
        weight: 28,
        reason: indicator,
        exactPhrases: [],
      });
    }
  } else if (traiMatch) {
    const suffix = `-${traiMatch[3]}` as '-S' | '-T' | '-P' | '-G';
    suffixCode = suffix;
    if (suffix === '-S') {
      headerType = 'Service (-S)';
      notes.push('TRAI Service (-S) header suffix used for service-related notifications.');
    } else if (suffix === '-T') {
      headerType = 'Transactional (-T)';
      notes.push('TRAI Transactional (-T) header suffix reserved for banking OTPs and transaction alerts.');
    } else if (suffix === '-P') {
      headerType = 'Promotional (-P)';
      notes.push('TRAI Promotional (-P) header suffix intended strictly for marketing or promotional offers.');
    } else {
      headerType = 'Government (-G)';
      notes.push('TRAI Government (-G) header suffix designated for government communications.');
    }

    notes.push(
      'Caution: A valid-looking TRAI suffix is a contextual signal only—never standalone proof that a message is legitimate.',
    );

    const hasUrgentPenalty =
      collectMatches(message, URGENCY_REGEX).length > 0 ||
      collectMatches(message, KYC_REGEX).length > 0 ||
      collectMatches(message, CAMPUS_PENALTY_REGEX).length > 0;
    if (suffix === '-P' && hasUrgentPenalty) {
      const indicator =
        'Promotional (-P) TRAI header paired with an urgent penalty, suspension, or debarment threat.';
      riskIndicators.push(indicator);
      triggers.push({
        key: 'sender_promo_urgent_mismatch',
        weight: 24,
        reason: indicator,
        exactPhrases: [],
      });
    }
  } else {
    headerType = 'Alphanumeric (No TRAI Suffix)';
    notes.push(
      'Alphanumeric sender ID without a standard Indian TRAI -S/-T/-P/-G category suffix. Verify sender independently.',
    );
  }

  return {
    analysis: {
      rawSender: sender,
      headerType,
      suffixCode,
      notes,
      riskIndicators,
    },
    triggers,
  };
}

export function runDeterministicAnalysis(
  sender: string,
  message: string,
): DeterministicAnalysisResult {
  const { analysis: senderAnalysis, triggers } = analyzeSenderHeader(sender, message);
  const extractedUrls = extractUrlsFromMessage(message);
  const localScamDna: ScamDnaItem[] = [];

  const addLocalDna = (item: ScamDnaItem) => {
    if (!item.supportingText || !message.includes(item.supportingText)) return;
    if (localScamDna.some((existing) => existing.technique === item.technique)) return;
    localScamDna.push(item);
  };

  const urgencyMatches = collectMatches(message, URGENCY_REGEX);
  if (urgencyMatches.length > 0) {
    triggers.push({
      key: 'false_urgency',
      weight: 18,
      reason: 'Uses urgent deadline or threat language designed to pressure immediate action.',
      exactPhrases: urgencyMatches,
    });
    addLocalDna({
      technique: 'False Urgency',
      status: 'Detected',
      supportingText: urgencyMatches[0],
      whySuspicious:
        'Creates artificial time pressure so recipients act before verifying through official channels.',
      potentialImpact:
        'Increases the chance of clicking malicious links or authorizing fraudulent UPI payments under panic.',
    });
  }

  const kycMatches = collectMatches(message, KYC_REGEX);
  if (kycMatches.length > 0) {
    triggers.push({
      key: 'kyc_account_suspension',
      weight: 28,
      reason: 'Threatens account suspension/blocking or requests urgent KYC/PAN/Aadhaar update.',
      exactPhrases: kycMatches,
    });
    addLocalDna({
      technique: 'KYC / Account Suspension Threat',
      status: 'Detected',
      supportingText: kycMatches[0],
      whySuspicious:
        'Threatens sudden account blocking over alleged KYC/PAN issues to force rushed compliance via SMS.',
      potentialImpact:
        'Exposes banking login credentials, PAN/Aadhaar identifiers, or OTPs on spoofed KYC pages.',
    });
  }

  const feeMatches = collectMatches(message, UPFRONT_FEE_REGEX);
  if (feeMatches.length > 0) {
    triggers.push({
      key: 'upfront_payment_fee',
      weight: 28,
      reason: 'Requests an upfront payment, registration fee, or urgent UPI transfer.',
      exactPhrases: feeMatches,
    });
    addLocalDna({
      technique: 'Upfront Payment Fraud',
      status: 'Detected',
      supportingText: feeMatches[0],
      whySuspicious:
        'Requests upfront payment or registration fees via SMS—a common hallmark of advance-fee fraud.',
      potentialImpact:
        'Direct monetary loss over UPI or cards, often followed by demands for additional processing charges.',
    });
  }

  const otpSolicitMatches = collectMatches(message, OTP_SOLICIT_REGEX);
  if (otpSolicitMatches.length > 0 && !SAFE_OTP_WARNING_REGEX.test(message)) {
    triggers.push({
      key: 'otp_pin_solicitation',
      weight: 34,
      reason: 'Solicits a sensitive OTP, UPI PIN, CVV, or account password.',
      exactPhrases: otpSolicitMatches,
    });
    addLocalDna({
      technique: 'OTP / PIN Solicitation',
      status: 'Detected',
      supportingText: otpSolicitMatches[0],
      whySuspicious:
        'Asks for an OTP, UPI PIN, CVV, or password—credentials legitimate institutions never request.',
      potentialImpact:
        'Immediate unauthorized bank debits or complete financial account takeover.',
    });
  }

  const internshipMatches = collectMatches(message, INTERNSHIP_REGEX);
  if (internshipMatches.length > 0) {
    triggers.push({
      key: 'fake_internship',
      weight: 20,
      reason: 'Uses unsolicited certified internship or stipend recruitment lure patterns.',
      exactPhrases: internshipMatches,
    });
    addLocalDna({
      technique: 'Fake Internship Recruitment',
      status: 'Detected',
      supportingText: internshipMatches[0],
      whySuspicious:
        'Uses attractive internship or stipend selection claims via SMS to target college students.',
      potentialImpact:
        'Loss of registration/training fees and harvesting of student identity documents.',
    });
  }

  const campusMatches = collectMatches(message, CAMPUS_PENALTY_REGEX);
  if (campusMatches.length > 0) {
    triggers.push({
      key: 'fake_university_notice',
      weight: 22,
      reason: 'Threatens exam hall ticket hold, debarment, or urgent campus fine.',
      exactPhrases: campusMatches,
    });
    addLocalDna({
      technique: 'Fake University Notification',
      status: 'Detected',
      supportingText: campusMatches[0],
      whySuspicious:
        'Leverages exam-season stress (hall ticket holds or debarment) to compel quick payment outside official ERP portals.',
      potentialImpact:
        'Students may pay fraudsters via fake UPI links or expose campus portal credentials.',
    });
  }

  const prizeMatches = collectMatches(message, PRIZE_REGEX);
  if (prizeMatches.length > 0) {
    triggers.push({
      key: 'prize_reward_lure',
      weight: 20,
      reason: 'Uses unexpected prize, lottery, or reward claim inducement.',
      exactPhrases: prizeMatches,
    });
    addLocalDna({
      technique: 'Prize / Reward Manipulation',
      status: 'Detected',
      supportingText: prizeMatches[0],
      whySuspicious:
        'Promises an unsolicited prize, lottery win, or reward to lure clicks or fee payments.',
      potentialImpact:
        'Leads to advance-fee losses or credential theft on spoofed claim pages.',
    });
  }

  const financialMatches = collectMatches(message, FINANCIAL_MANIPULATION_REGEX);
  if (financialMatches.length > 0) {
    triggers.push({
      key: 'financial_manipulation',
      weight: 20,
      reason: 'Uses financial payment, fine, refund, or UPI link pressure.',
      exactPhrases: financialMatches,
    });
    addLocalDna({
      technique: 'Financial Manipulation',
      status: 'Detected',
      supportingText: financialMatches[0],
      whySuspicious:
        'Steers recipients toward approving a money transfer or UPI collect request directly from SMS.',
      potentialImpact:
        'Unauthorized UPI debit or exposure of banking credentials.',
    });
  }

  const credMatches = collectMatches(message, CREDENTIAL_HARVEST_REGEX);
  if (credMatches.length > 0 && extractedUrls.length > 0) {
    triggers.push({
      key: 'credential_harvesting',
      weight: 24,
      reason: 'Directs the user to update or verify sensitive account details via an embedded link.',
      exactPhrases: credMatches,
    });
    addLocalDna({
      technique: 'Credential Harvesting',
      status: 'Detected',
      supportingText: credMatches[0],
      whySuspicious:
        'Combines account/KYC verification prompts with an embedded external URL.',
      potentialImpact:
        'Capture of login passwords, banking PINs, or government ID numbers on phishing sites.',
    });
  }

  const brandMatches = collectMatches(message, BRAND_KEYWORDS_REGEX);
  if (
    brandMatches.length > 0 &&
    (senderAnalysis.riskIndicators.length > 0 || extractedUrls.length > 0) &&
    !SAFE_OTP_WARNING_REGEX.test(message)
  ) {
    addLocalDna({
      technique: 'Brand Impersonation',
      status: 'Detected',
      supportingText: brandMatches[0],
      whySuspicious:
        'References a trusted bank, tech brand, or institution alongside an unverified sender or external SMS link.',
      potentialImpact:
        'Exploits brand trust so recipients lower skepticism and share sensitive details.',
    });
  }

  const authorityMatches = collectMatches(message, AUTHORITY_KEYWORDS_REGEX);
  if (authorityMatches.length > 0 && (urgencyMatches.length > 0 || feeMatches.length > 0 || campusMatches.length > 0)) {
    addLocalDna({
      technique: 'Authority Impersonation',
      status: 'Detected',
      supportingText: authorityMatches[0],
      whySuspicious:
        'Invokes institutional, regulatory, or disciplinary authority to intimidate the recipient into acting quickly.',
      potentialImpact:
        'Compels victims to comply with fraudulent payment or verification demands out of fear.',
    });
  }

  const apkMatches = collectMatches(message, APK_REGEX);
  if (apkMatches.length > 0) {
    triggers.push({
      key: 'url_apk_download',
      weight: 32,
      reason: 'Prompts downloading or installing an Android APK outside official app stores.',
      exactPhrases: apkMatches,
    });
  }

  // Deduplicate exact phrases that actually occur in message
  const phraseSet = new Set<string>();
  for (const t of triggers) {
    for (const p of t.exactPhrases) {
      if (p && message.includes(p)) {
        phraseSet.add(p);
      }
    }
  }
  for (const dna of localScamDna) {
    if (dna.supportingText && message.includes(dna.supportingText)) {
      phraseSet.add(dna.supportingText);
    }
  }
  for (const url of extractedUrls) {
    if (message.includes(url)) {
      phraseSet.add(url);
    }
  }

  const redFlags = Array.from(new Set(triggers.map((t) => t.reason)));

  const localExplanation =
    triggers.length > 0
      ? `Local deterministic analysis identified ${triggers.length} risk signal${triggers.length === 1 ? '' : 's'} including ${redFlags.slice(0, 2).join(' ')} Verify this claim independently through official bank or campus channels before taking any action.`
      : 'Local deterministic rules did not find urgent scam phrasing, upfront fee demands, or credential solicitation in this message. Because no automated check can guarantee safety, still verify the sender and confirm whether you initiated any referenced activity.';

  const localSafeNextStep =
    triggers.length > 0
      ? 'Do not click embedded links, pay fees, or share OTPs/UPI PINs. Verify directly through your official bank app, university ERP portal, or campus helpdesk.'
      : 'Never share OTPs, passwords, or UPI PINs with anyone, and independently confirm any unexpected financial or campus alert.';

  return {
    senderAnalysis,
    triggers,
    localScamDna,
    highlightedPhrases: Array.from(phraseSet),
    redFlags,
    extractedUrls,
    localExplanation,
    localSafeNextStep,
  };
}
