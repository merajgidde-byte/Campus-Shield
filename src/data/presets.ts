import { API_VERSION, type LocalPreset } from '../../shared/types.ts';
import { STANDARD_DISCLAIMER } from '../../shared/schemas.ts';

const PRESET_TIMESTAMP = '2026-12-05T00:00:00.000Z';

export const LOCAL_PRESETS: LocalPreset[] = [
  {
    id: 'bank-kyc-scam',
    label: 'Bank KYC Scam',
    shortTag: 'High Risk',
    sender: '+91 9820411920',
    message:
      'URGENT: Your SBI YONO account will be suspended today due to incomplete PAN KYC. Update immediately at http://bit.ly/sbi-kyc99 to avoid permanent block.',
    analysis: {
      apiVersion: API_VERSION,
      source: 'preset_local',
      analyzedAt: PRESET_TIMESTAMP,
      sender: '+91 9820411920',
      message:
        'URGENT: Your SBI YONO account will be suspended today due to incomplete PAN KYC. Update immediately at http://bit.ly/sbi-kyc99 to avoid permanent block.',
      riskLevel: 'High Risk',
      riskScore: 94,
      highlightedPhrases: [
        'URGENT',
        'SBI YONO account will be suspended today',
        'incomplete PAN KYC',
        'Update immediately',
        'http://bit.ly/sbi-kyc99',
        'avoid permanent block',
      ],
      redFlags: [
        'Personal 10-digit Indian mobile number (+91 9820411920) claiming to represent SBI YONO instead of a registered TRAI banking header.',
        'False urgency threatening immediate account suspension and permanent block today.',
        'Unencrypted HTTP shortened link (bit.ly) hiding the real destination domain.',
        'PAN KYC update request delivered via external SMS link rather than the official banking app.',
      ],
      explanation:
        'This message exhibits classic Indian banking KYC phishing indicators: it uses a personal 10-digit mobile number to impersonate SBI YONO, creates artificial urgency with an immediate suspension threat, and directs the recipient to an unencrypted shortened link. Legitimate Indian banks do not ask customers to update PAN KYC through shortened HTTP links sent from personal mobile numbers.',
      safeNextStep:
        'Do not tap the link or reply. Open the official SBI YONO app directly or contact your home branch using the number printed on the back of your debit card.',
      senderAnalysis: {
        rawSender: '+91 9820411920',
        headerType: 'Personal 10-Digit Mobile',
        suffixCode: null,
        notes: [
          'Message originates from a standard 10-digit Indian mobile number (+91), not a registered TRAI alphanumeric entity header.',
        ],
        riskIndicators: [
          'Personal 10-digit mobile number paired with a banking brand claim (SBI YONO).',
        ],
      },
      scamDna: [
        {
          technique: 'Brand Impersonation',
          status: 'Detected',
          supportingText: 'Your SBI YONO account',
          whySuspicious:
            'Claims to represent SBI YONO while originating from a personal mobile number and linking to a third-party URL shortener.',
          potentialImpact:
            'Victims may enter internet banking credentials, PAN details, or OTPs on a spoofed SBI portal.',
        },
        {
          technique: 'KYC / Account Suspension Threat',
          status: 'Detected',
          supportingText: 'will be suspended today due to incomplete PAN KYC',
          whySuspicious:
            'Uses fear of losing bank account access over an alleged KYC lapse to push rushed compliance.',
          potentialImpact:
            'Leads to credential harvesting or unauthorized account takeover under panic.',
        },
        {
          technique: 'False Urgency',
          status: 'Detected',
          supportingText: 'Update immediately',
          whySuspicious:
            'Pressures the recipient to act without pausing to verify through official channels.',
          potentialImpact:
            'Bypasses critical verification habits and increases likelihood of clicking a malicious link.',
        },
        {
          technique: 'Credential Harvesting',
          status: 'Detected',
          supportingText: 'http://bit.ly/sbi-kyc99',
          whySuspicious:
            'Directs users to an obfuscated, unencrypted shortened URL crafted to resemble a bank KYC path.',
          potentialImpact:
            'Exposure of login IDs, passwords, PAN/Aadhaar identifiers, and transaction OTPs.',
        },
      ],
      urlIntelligence: [
        {
          id: 'preset-url-kyc-1',
          originalUrl: 'http://bit.ly/sbi-kyc99',
          displayUrl: 'http://bit.ly/sbi-kyc99',
          domain: 'bit.ly',
          protocol: 'http:',
          structureSummary: 'HTTP (unencrypted) · Shortener host bit.ly · Path /sbi-kyc99',
          isShortened: true,
          shortenerProvider: 'Bitly (bit.ly)',
          httpsAvailable: false,
          reputationResult: 'Local offline preset — live threat-intelligence lookup not executed',
          reputationProvider: null,
          brandImpersonationSignal:
            'URL path contains banking brand keyword ("sbi-kyc") hosted on a generic URL shortener rather than sbi.co.in.',
          redirectDestination: null,
          redirectStatus: 'unverified',
          threatClassification: 'Suspicious',
          verificationState: 'unavailable',
          statusMessage:
            'URL verification currently unavailable. This link has not been verified.',
          retryable: true,
        },
      ],
      combinedVerdict: {
        classification: 'High Risk',
        riskScore: 94,
        keyReasons: [
          'Personal 10-digit number impersonating SBI YONO (sender-brand mismatch).',
          'KYC suspension threat combined with immediate action deadline.',
          'Unencrypted shortened URL containing banking KYC keywords in path.',
        ],
        signalBreakdown: {
          deterministicIndicators: 4,
          scamDnaTechniques: 4,
          urlSignals: 2,
          senderSignals: 1,
          deduplicatedTriggers: 5,
        },
        verificationLimitations: [
          'Loaded from local deterministic demo preset with zero external API calls.',
          'Shortened link destination and live reputation databases were not queried in preset mode.',
          'Risk score is an explainable heuristic result, not a probability of fraud.',
        ],
      },
      safetyActions: [
        {
          title: 'Do not click the shortened link or reply to the sender',
          detail:
            'Never enter banking credentials, PAN details, or OTPs on web pages opened from SMS links.',
          category: 'immediate',
        },
        {
          title: 'Verify KYC status only inside the official bank app or branch',
          detail:
            'Open the official SBI YONO app from your home screen or call the customer care number listed on sbi.co.in.',
          category: 'verification',
        },
        {
          title: 'Report suspected financial phishing in India',
          detail:
            'Report suspicious communication on Sanchar Saathi Chakshu (sancharsaathi.gov.in). If money was debited or credentials were entered, immediately call 1930 and file a complaint at cybercrime.gov.in.',
          category: 'reporting',
        },
      ],
      disclaimer: STANDARD_DISCLAIMER,
    },
  },
  {
    id: 'fake-internship-offer',
    label: 'Fake Internship Offer',
    shortTag: 'High Risk',
    sender: '+91 8105593412',
    message:
      'Congratulations! You are selected for Google-certified Summer Internship with Rs 15,000 stipend. Pay Rs 499 registration fee within 2 hours to confirm seat: https://tinyurl.com/intern-reg26',
    analysis: {
      apiVersion: API_VERSION,
      source: 'preset_local',
      analyzedAt: PRESET_TIMESTAMP,
      sender: '+91 8105593412',
      message:
        'Congratulations! You are selected for Google-certified Summer Internship with Rs 15,000 stipend. Pay Rs 499 registration fee within 2 hours to confirm seat: https://tinyurl.com/intern-reg26',
      riskLevel: 'High Risk',
      riskScore: 91,
      highlightedPhrases: [
        'Google-certified Summer Internship',
        'Rs 15,000 stipend',
        'Pay Rs 499 registration fee',
        'within 2 hours',
        'https://tinyurl.com/intern-reg26',
      ],
      redFlags: [
        'Requests an upfront registration fee (Rs 499) to secure an internship seat—reputable internships do not charge candidates to join.',
        'Sent from an unverified 10-digit personal mobile number while invoking a major tech brand name.',
        'Artificial 2-hour deadline designed to stop students from verifying with their college placement cell.',
        'Uses a shortened link (tinyurl.com) that masks the payment or form destination (HTTPS alone does not make a link safe).',
      ],
      explanation:
        'This message matches a widespread student internship fee scam in India. It combines a prestigious brand lure and attractive stipend with an upfront Rs 499 registration fee, a tight 2-hour deadline, and a shortened link sent from a personal mobile number. Legitimate companies and campus placement drives never charge upfront fees to confirm an internship selection.',
      safeNextStep:
        'Do not pay any registration fee or submit personal documents via the link. Verify all internship offers with your university Training & Placement Cell and official company career portals.',
      senderAnalysis: {
        rawSender: '+91 8105593412',
        headerType: 'Personal 10-Digit Mobile',
        suffixCode: null,
        notes: [
          'Message originates from a personal 10-digit Indian mobile number rather than an official corporate or institutional sender header.',
        ],
        riskIndicators: [
          'Personal mobile number used to deliver an unsolicited corporate-branded internship selection notice.',
        ],
      },
      scamDna: [
        {
          technique: 'Fake Internship Recruitment',
          status: 'Detected',
          supportingText: 'selected for Google-certified Summer Internship with Rs 15,000 stipend',
          whySuspicious:
            'Promises unsolicited selection for a high-profile certified internship with a guaranteed stipend via SMS.',
          potentialImpact:
            'Financial loss of fees plus harvesting of student resumes, Aadhaar/ID proofs, and contact lists.',
        },
        {
          technique: 'Upfront Payment Fraud',
          status: 'Detected',
          supportingText: 'Pay Rs 499 registration fee',
          whySuspicious:
            'Demands upfront money from a candidate to confirm a seat, a hallmark of advance-fee recruitment scams.',
          potentialImpact:
            'Direct UPI/card financial loss and potential follow-up requests for larger training or certificate fees.',
        },
        {
          technique: 'Brand Impersonation',
          status: 'Detected',
          supportingText: 'Google-certified',
          whySuspicious:
            'Uses a trusted global technology brand to manufacture credibility from an unverified personal mobile number.',
          potentialImpact:
            'Students drop skepticism due to perceived brand endorsement.',
        },
        {
          technique: 'False Urgency',
          status: 'Detected',
          supportingText: 'within 2 hours',
          whySuspicious:
            'Imposes a short countdown window so the student pays before consulting faculty or peers.',
          potentialImpact:
            'Prevents verification with campus placement coordinators.',
        },
      ],
      urlIntelligence: [
        {
          id: 'preset-url-intern-1',
          originalUrl: 'https://tinyurl.com/intern-reg26',
          displayUrl: 'https://tinyurl.com/intern-reg26',
          domain: 'tinyurl.com',
          protocol: 'https:',
          structureSummary: 'HTTPS · Shortener host tinyurl.com · Path /intern-reg26',
          isShortened: true,
          shortenerProvider: 'TinyURL (tinyurl.com)',
          httpsAvailable: true,
          reputationResult: 'Local offline preset — live threat-intelligence lookup not executed',
          reputationProvider: null,
          brandImpersonationSignal:
            'Shortened link hides destination; official Google recruitment uses verified google.com career portals.',
          redirectDestination: null,
          redirectStatus: 'unverified',
          threatClassification: 'Suspicious',
          verificationState: 'unavailable',
          statusMessage:
            'URL verification currently unavailable. This link has not been verified.',
          retryable: true,
        },
      ],
      combinedVerdict: {
        classification: 'High Risk',
        riskScore: 91,
        keyReasons: [
          'Upfront registration fee (Rs 499) requested to confirm an internship seat.',
          'Unsolicited high-brand internship & stipend offer sent from a 10-digit personal mobile number.',
          '2-hour urgency window paired with a shortened TinyURL link (HTTPS does not prove legitimacy).',
        ],
        signalBreakdown: {
          deterministicIndicators: 4,
          scamDnaTechniques: 4,
          urlSignals: 2,
          senderSignals: 1,
          deduplicatedTriggers: 5,
        },
        verificationLimitations: [
          'Loaded from local deterministic demo preset with zero external API calls.',
          'HTTPS only encrypts traffic to the shortener; it does not verify that the destination is legitimate.',
          'Risk score is an explainable heuristic result, not a probability of fraud.',
        ],
      },
      safetyActions: [
        {
          title: 'Never pay upfront fees for internships or job interviews',
          detail:
            'Legitimate employers do not collect registration, seat-confirmation, or onboarding fees over UPI or shortened SMS links.',
          category: 'immediate',
        },
        {
          title: 'Cross-check with your University Placement Cell',
          detail:
            'Verify internship drives directly through official college notices, university email domains, or official company career pages.',
          category: 'verification',
        },
        {
          title: 'Report scam numbers and recruitment fraud',
          detail:
            'Alert your campus IT/placement office so other students are warned. Report fraudulent links at sancharsaathi.gov.in or cybercrime.gov.in (call 1930 if money was transferred).',
          category: 'reporting',
        },
      ],
      disclaimer: STANDARD_DISCLAIMER,
    },
  },
  {
    id: 'fake-campus-fee-alert',
    label: 'Fake Campus Fee Alert',
    shortTag: 'High Risk',
    sender: 'VM-EDUINF-P',
    message:
      'Final Reminder: Your semester exam hall ticket is on hold due to pending library fine of Rs 350. Clear immediately via UPI link http://pay-edu-fee.in to avoid debarment.',
    analysis: {
      apiVersion: API_VERSION,
      source: 'preset_local',
      analyzedAt: PRESET_TIMESTAMP,
      sender: 'VM-EDUINF-P',
      message:
        'Final Reminder: Your semester exam hall ticket is on hold due to pending library fine of Rs 350. Clear immediately via UPI link http://pay-edu-fee.in to avoid debarment.',
      riskLevel: 'High Risk',
      riskScore: 89,
      highlightedPhrases: [
        'Final Reminder',
        'semester exam hall ticket is on hold',
        'pending library fine of Rs 350',
        'Clear immediately',
        'http://pay-edu-fee.in',
        'avoid debarment',
      ],
      redFlags: [
        'TRAI Promotional suffix (-P) on sender VM-EDUINF-P contradicts an urgent administrative exam-debarment notice.',
        'Uses academic anxiety (hall ticket hold and exam debarment) to pressure immediate UPI payment.',
        'Directs students to an unencrypted HTTP generic payment domain (pay-edu-fee.in) instead of an official university .edu.in/.ac.in ERP portal.',
        'Requests immediate UPI transfer via an external SMS link.',
      ],
      explanation:
        'This alert carries multiple red flags of a spoofed university fee scam. Although it uses a TRAI-formatted header, the -P suffix denotes a Promotional sender—not a Service (-S) or institutional notice—which conflicts with a severe exam debarment threat. Official library fines and hall ticket holds should only be checked inside your university student ERP portal, never paid through an unencrypted third-party HTTP link.',
      safeNextStep:
        'Do not open the HTTP link or authorize any UPI payment request. Log in directly to your official university student portal or visit the campus library/accounts desk to verify any dues.',
      senderAnalysis: {
        rawSender: 'VM-EDUINF-P',
        headerType: 'Promotional (-P)',
        suffixCode: '-P',
        notes: [
          'Matches TRAI DLT alphanumeric format with a -P (Promotional) suffix.',
          'A valid TRAI header format never guarantees legitimacy on its own.',
        ],
        riskIndicators: [
          'Promotional (-P) header paired with an urgent academic penalty and exam debarment threat.',
        ],
      },
      scamDna: [
        {
          technique: 'Fake University Notification',
          status: 'Detected',
          supportingText: 'Your semester exam hall ticket is on hold due to pending library fine of Rs 350',
          whySuspicious:
            'Fabricates an urgent campus administrative penalty from a generic promotional header without naming the student, roll number, or official university domain.',
          potentialImpact:
            'Tricks students into paying fraudsters or entering ERP/UPI credentials on a fake fee portal.',
        },
        {
          technique: 'False Urgency',
          status: 'Detected',
          supportingText: 'Clear immediately',
          whySuspicious:
            'Combines "Final Reminder" with immediate payment pressure and debarment threats.',
          potentialImpact:
            'Causes students to pay quickly during exam season without verifying their official fee ledger.',
        },
        {
          technique: 'Financial Manipulation',
          status: 'Detected',
          supportingText: 'via UPI link http://pay-edu-fee.in',
          whySuspicious:
            'Uses a small, plausible fine amount (Rs 350) over an unencrypted third-party domain to trigger quick UPI approval.',
          potentialImpact:
            'Direct UPI debit to a mule account or malicious UPI collect/PIN harvesting.',
        },
        {
          technique: 'Authority Impersonation',
          status: 'Detected',
          supportingText: 'avoid debarment',
          whySuspicious:
            'Invokes institutional disciplinary authority (exam debarment) to compel compliance.',
          potentialImpact:
            'Exploits student fear of missing semester exams.',
        },
      ],
      urlIntelligence: [
        {
          id: 'preset-url-campus-1',
          originalUrl: 'http://pay-edu-fee.in',
          displayUrl: 'http://pay-edu-fee.in',
          domain: 'pay-edu-fee.in',
          protocol: 'http:',
          structureSummary: 'HTTP (unencrypted) · Domain pay-edu-fee.in · Generic payment lookalike',
          isShortened: false,
          shortenerProvider: null,
          httpsAvailable: false,
          reputationResult: 'Local offline preset — live threat-intelligence lookup not executed',
          reputationProvider: null,
          brandImpersonationSignal:
            'Generic education-fee domain ("pay-edu-fee.in") over plain HTTP rather than an official university .edu.in / .ac.in domain.',
          redirectDestination: null,
          redirectStatus: 'not_applicable',
          threatClassification: 'Suspicious',
          verificationState: 'unavailable',
          statusMessage:
            'URL verification currently unavailable. This link has not been verified.',
          retryable: true,
        },
      ],
      combinedVerdict: {
        classification: 'High Risk',
        riskScore: 89,
        keyReasons: [
          'Promotional (-P) TRAI header used for an urgent exam hall ticket debarment threat.',
          'Unencrypted HTTP third-party domain (pay-edu-fee.in) requesting immediate UPI fee clearance.',
          'Lacks verifiable student/institution specifics while leveraging high-stress exam penalty pressure.',
        ],
        signalBreakdown: {
          deterministicIndicators: 4,
          scamDnaTechniques: 4,
          urlSignals: 2,
          senderSignals: 1,
          deduplicatedTriggers: 5,
        },
        verificationLimitations: [
          'Loaded from local deterministic demo preset with zero external API calls.',
          'Live URL reputation databases were not queried in preset mode.',
          'Risk score is an explainable heuristic result, not a probability of fraud.',
        ],
      },
      safetyActions: [
        {
          title: 'Do not pay fees through SMS links or unverified UPI requests',
          detail:
            'Never enter your UPI PIN on links received via SMS. Entering a UPI PIN always authorizes money leaving your account.',
          category: 'immediate',
        },
        {
          title: 'Check your official student ERP portal and library desk',
          detail:
            'Open your university website directly by typing the official address in your browser or contact the exam cell / library counter.',
          category: 'verification',
        },
        {
          title: 'Warn campus administration and report fraud',
          detail:
            'Share the spoofed header with your college IT helpdesk. Report to cybercrime.gov.in or dial 1930 immediately if a UPI payment was completed.',
          category: 'reporting',
        },
      ],
      disclaimer: STANDARD_DISCLAIMER,
    },
  },
  {
    id: 'legitimate-bank-otp',
    label: 'Legitimate Bank OTP',
    shortTag: 'Low Risk',
    sender: 'AX-HDFCBK-T',
    syntheticNote:
      'Synthetic demonstration sample only — OTP 482910 and card ending XX4912 are fictional test values, never real credentials.',
    message:
      '482910 is your OTP for Rs 1,249.00 transaction at Campus Bookstore using HDFC Bank Card ending XX4912. Valid for 10 mins. Do not share OTP with anyone.',
    analysis: {
      apiVersion: API_VERSION,
      source: 'preset_local',
      analyzedAt: PRESET_TIMESTAMP,
      sender: 'AX-HDFCBK-T',
      message:
        '482910 is your OTP for Rs 1,249.00 transaction at Campus Bookstore using HDFC Bank Card ending XX4912. Valid for 10 mins. Do not share OTP with anyone.',
      riskLevel: 'Low Risk',
      riskScore: 10,
      highlightedPhrases: [],
      redFlags: [],
      explanation:
        'This synthetic demonstration message follows standard Indian transactional banking OTP patterns: it uses a TRAI Transactional (-T) sender header, specifies the exact transaction amount, merchant name, and masked card suffix, contains no external links, and explicitly warns not to share the OTP. Even for low-risk messages, always confirm that you personally initiated the listed transaction.',
      safeNextStep:
        'If you initiated this transaction, enter the OTP only on the official checkout screen and never share it with anyone. If you did not initiate this payment, ignore the OTP and immediately check your card activity or call your bank.',
      senderAnalysis: {
        rawSender: 'AX-HDFCBK-T',
        headerType: 'Transactional (-T)',
        suffixCode: '-T',
        notes: [
          'Matches TRAI DLT alphanumeric format with a -T (Transactional) suffix used for banking OTPs.',
          'Important: A valid -T suffix is a contextual reference signal only and never standalone proof of legitimacy.',
        ],
        riskIndicators: [],
      },
      scamDna: [],
      urlIntelligence: [],
      combinedVerdict: {
        classification: 'Low Risk',
        riskScore: 10,
        keyReasons: [
          'No suspicious URLs, upfront fee demands, account suspension threats, or credential harvesting requests detected.',
          'Includes explicit transaction context (amount, merchant, masked card ending) and standard anti-sharing warning.',
          'Sender suffix (-T) aligns with transactional banking OTP messaging, though users must still confirm they initiated the transaction.',
        ],
        signalBreakdown: {
          deterministicIndicators: 0,
          scamDnaTechniques: 0,
          urlSignals: 0,
          senderSignals: 0,
          deduplicatedTriggers: 0,
        },
        verificationLimitations: [
          'Loaded from local deterministic demo preset with zero external API calls.',
          'Synthetic demonstration text only; never submit real active OTPs or card details into web tools.',
          'Low risk does not guarantee safety if you did not initiate the transaction yourself.',
        ],
      },
      safetyActions: [
        {
          title: 'Never share an OTP, password, or UPI PIN with anyone',
          detail:
            'No bank official, customer support agent, or merchant will ever legitimately call or message asking you to read back an OTP.',
          category: 'immediate',
        },
        {
          title: 'Confirm you initiated the exact merchant and amount',
          detail:
            'If you did not trigger a payment of Rs 1,249.00 at Campus Bookstore, do not share the code and review your bank app for unauthorized attempts.',
          category: 'verification',
        },
        {
          title: 'Know where to report unauthorized card attempts',
          detail:
            'Contact your bank helpline directly to freeze/block a compromised card, and report financial cyber fraud in India via 1930 or cybercrime.gov.in.',
          category: 'reporting',
        },
      ],
      disclaimer: STANDARD_DISCLAIMER,
    },
  },
];
