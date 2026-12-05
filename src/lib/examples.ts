export interface TestExample {
  id: string;
  label: string;
  mode: 'message' | 'email' | 'manipulation' | 'url';
  sender?: string;
  subject?: string;
  content: string;
}

export const TEST_EXAMPLES: TestExample[] = [
  {
    id: 'kyc-bank',
    label: 'Bank KYC Threat',
    mode: 'message',
    content:
      'ALERT: Your bank account will be frozen within 2 hours due to expired KYC verification. Click https://secure-kyc-verify-account.xyz/login and reply with your 6-digit OTP to prevent permanent suspension. Do not share this with anyone.',
  },
  {
    id: 'police-secrecy',
    label: 'Authority & Secrecy Scam',
    mode: 'manipulation',
    content:
      'This is Officer Miller from the Federal Enforcement Department. An arrest warrant has been issued under your name for unpaid tax penalties. Stay on the line and keep this investigation strictly confidential. Do not inform your family or bank teller. Pay the $900 clearance fee via Apple Gift Card within 1 hour to avoid arrest.',
  },
  {
    id: 'fake-email',
    label: 'Spoofed PayPal Email',
    mode: 'email',
    sender: 'PayPal Security Team <security.alerts.billing@gmail.com>',
    subject: 'FINAL NOTICE: Unusual login & $640.00 unauthorized charge',
    content:
      'We noticed an unusual login attempt on your account. Your balance is temporarily locked. Confirm your identity immediately at https://paypal-security-resolution.top/verify-card or legal action and account termination will follow today.',
  },
  {
    id: 'fake-job',
    label: 'Task / Job Scam',
    mode: 'message',
    content:
      'Hi! Our HR team saw your profile. Earn $350 daily from home by liking YouTube videos! No interview required, hired immediately. Contact our HR manager on Telegram and pay a small $45 registration deposit via USDT to unlock your daily salary.',
  },
  {
    id: 'legit-msg',
    label: 'Normal Appointment SMS',
    mode: 'message',
    content:
      'Reminder: You have a dental cleaning scheduled for Thursday at 10:30 AM with Oakwood Dental Clinic. Reply C to confirm or call our front desk during office hours if you need to reschedule.',
  },
  {
    id: 'misspelled-paypal',
    label: 'Misspelled Domain (paypa1)',
    mode: 'url',
    content: 'https://paypa1-secure-login.xyz/auth',
  },
  {
    id: 'suspicious-url',
    label: 'Fake Banking Subdomain',
    mode: 'url',
    content: 'https://login.verify-chase-account-alert.xyz/kyc/update',
  },
  {
    id: 'raw-ip-url',
    label: 'IP-Address Link',
    mode: 'url',
    content: 'http://198.51.100.42/bank-kyc/login',
  },
  {
    id: 'shortener-url',
    label: 'URL Shortener',
    mode: 'url',
    content: 'https://bit.ly/3xClaimTaxRefundNow',
  },
  {
    id: 'ordinary-url',
    label: 'Ordinary Domain',
    mode: 'url',
    content: 'https://wikipedia.org',
  },
];

export interface AwarenessPattern {
  id: string;
  number: string;
  title: string;
  scammerHook: string;
  realTruth: string;
  redFlagExample: string;
  safeAction: string;
}

export const AWARENESS_PATTERNS: AwarenessPattern[] = [
  {
    id: 'otp-takeover',
    number: '01',
    title: 'OTP, PIN & Remote Access Traps',
    scammerHook: '"Read me the 6-digit code we just texted you to cancel the fraudulent charge."',
    realTruth:
      'That 6-digit code is actually the key to reset your password or approve a bank transfer. Real bank staff never need your OTP, PIN, CVV, or screen-sharing apps like AnyDesk.',
    redFlagExample: 'Asking for a verification code while keeping you on the phone.',
    safeAction: 'Hang up immediately and call the number printed on the back of your card.',
  },
  {
    id: 'authority-fear',
    number: '02',
    title: 'Government, Police & Arrest Threats',
    scammerHook: '"There is a warrant for your arrest or a customs package in your name. Pay now to clear it."',
    realTruth:
      'Government agencies, tax offices, and courts do not call demanding immediate payment by gift card, crypto, or wire transfer—and they never demand secrecy.',
    redFlagExample: 'Threatening arrest, deportation, or frozen assets within 1–2 hours.',
    safeAction: 'Pause, breathe, and check with a trusted family member before doing anything.',
  },
  {
    id: 'secrecy',
    number: '03',
    title: 'Secrecy & Isolation Orders',
    scammerHook: '"Do not tell your bank teller or family—this is a confidential federal investigation."',
    realTruth:
      'Scammers demand secrecy because anyone outside the call—your family or a bank clerk—will immediately recognize the scam and stop you.',
    redFlagExample: 'Telling you to lie to the bank clerk about why you are withdrawing cash.',
    safeAction: 'Any request to keep a payment secret is an automatic STOP signal.',
  },
  {
    id: 'banking-kyc',
    number: '04',
    title: 'Urgent Bank & KYC Suspension Texts',
    scammerHook: '"Your account is suspended due to expired KYC. Tap here to reactivate today."',
    realTruth:
      'These links lead to fake lookalike login pages that steal your username, password, and card numbers.',
    redFlagExample: 'Strange domain names (.xyz, .top) or shortened links pretending to be your bank.',
    safeAction: 'Never tap the link. Open your official banking app directly from your phone.',
  },
  {
    id: 'fake-jobs',
    number: '05',
    title: 'Easy Daily Task & Fake Job Offers',
    scammerHook: '"Earn $300/day liking videos! Just send a small deposit to unlock higher-paying tasks."',
    realTruth:
      'Real jobs pay you—you never pay registration fees, training deposits, or crypto top-ups to unlock your own salary.',
    redFlagExample: 'Recruiters moving interviews to Telegram/WhatsApp and asking for upfront deposits.',
    safeAction: 'Walk away the moment any employer asks you to send money first.',
  },
  {
    id: 'fake-crypto',
    number: '06',
    title: 'Guaranteed Profit & Recovery Scams',
    scammerHook: '"Our VIP trading group guarantees 10x returns with zero risk."',
    realTruth:
      'No investment can guarantee risk-free profits. Dashboards often show fake profits, then demand "tax" or "withdrawal fees" when you try to cash out.',
    redFlagExample: 'Asking for extra fees to unlock profits you supposedly already earned.',
    safeAction: 'Never send additional money to "unlock" a payout or recover past losses.',
  },
];
