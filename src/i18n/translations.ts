import {
  BuildingKind,
  CrestId,
  DifficultyLevel,
  Faction,
  LanguageCode,
  MissileKind,
  ResourceNodeKind,
  TensionPhase,
  TerrainBiome,
  UnitKind,
} from '../game/types';

export interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  shortLabel: string;
  dir: 'rtl' | 'ltr';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'fa', nativeLabel: 'فارسی', shortLabel: 'FA', dir: 'rtl' },
  { code: 'en', nativeLabel: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'ru', nativeLabel: 'Русский', shortLabel: 'RU', dir: 'ltr' },
  { code: 'uk', nativeLabel: 'Українська', shortLabel: 'UK', dir: 'ltr' },
  { code: 'zh', nativeLabel: '中文', shortLabel: 'ZH', dir: 'ltr' },
  { code: 'ja', nativeLabel: '日本語', shortLabel: 'JA', dir: 'ltr' },
  { code: 'de', nativeLabel: 'Deutsch', shortLabel: 'DE', dir: 'ltr' },
];

export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isValidLanguage(raw: unknown): raw is LanguageCode {
  return (
    raw === 'fa' ||
    raw === 'en' ||
    raw === 'ru' ||
    raw === 'uk' ||
    raw === 'zh' ||
    raw === 'ja' ||
    raw === 'de'
  );
}

export function getLanguageDir(lang: LanguageCode): 'rtl' | 'ltr' {
  return lang === 'fa' ? 'rtl' : 'ltr';
}

export interface TranslationBundle {
  brandTitle: string;
  brandSubtitle: string;
  breathingTag: string;
  hardTag: string;
  platformTag: string;
  languageSelectorLabel: string;
  chooseFlag: string;
  dynamicWorldHint: string;
  difficultyTitle: string;
  diffNormal: string;
  diffHard: string;
  diffBrutal: string;
  demoHeading: string;
  demoBadge: string;
  demoDesc: string;
  demoUsernameLabel: string;
  usernameGateDesc: string;
  usernameGateSubmit: string;
  usernameInvalidMin: string;
  usernameInvalidGeneric: string;
  demoEnemyLabel: string;
  enemyCountRangeError: string;
  startDemoBtn: string;
  water: string;
  wheat: string;
  wood: string;
  stone: string;
  army: string;
  enemiesLabel: string;
  gameDollarsLabel: string;
  timeLabel: string;
  house: string;
  apartment: string;
  barracks: string;
  farm: string;
  quarry: string;
  wall: string;
  trench: string;
  demolishBtn: string;
  missile1: string;
  missile2: string;
  missile3: string;
  missilesLabel: string;
  populationLabel: string;
  transferToAllyBtn: string;
  kmLabel: string;
  rifleSquare: string;
  rifleDiamond: string;
  rifleScout: string;
  rifleElite: string;
  bomber: string;
  flagBearer: string;
  tank: string;
  territoryAreaLabel: string;
  selectAllArmy: string;
  cancelBuild: string;
  diplomacyBtn: string;
  marketBtn: string;
  diplomacyTitle: string;
  marketTitle: string;
  timedPeace: string;
  permanentAlliance: string;
  breakPact: string;
  peaceMinutes: string;
  signPeaceBtn: string;
  signAllianceBtn: string;
  statusWar: string;
  statusPeace: string;
  statusAlliance: string;
  statusDefeated: string;
  diplomacyLockedNotice: string;
  systemMarketTab: string;
  sellBtn: string;
  buyBtn: string;
  quantityLabel: string;
  pauseTitle: string;
  resumeBtn: string;
  restartBtn: string;
  backToTitleBtn: string;
  victoryTitle: string;
  defeatTitle: string;
  playAgainBtn: string;
  controlsHint: string;
  tabBuild: string;
  tabArmy: string;
  tabTactics: string;
  tabDiplomacy: string;
  tabMarket: string;
  myCastle: string;
  toolCommand: string;
  toolPan: string;
  plantedFlag: string;
  plantFlagBtn: string;
  buildCastleFromFlagBtn: string;
  flagBearerSelectedLabel: string;
  freeLabel: string;
  walletBtn: string;
  vaultBtn: string;
  tournamentsBtn: string;
  walletModalTitle: string;
  walletOnlyTitle: string;
  walletOnlyDesc: string;
  connectMetaMask: string;
  connectTrustWallet: string;
  connectWalletConnect: string;
  walletConnectedMsg: string;
  walletLinkedMsg: string;
  walletNotDetectedMsg: string;
  walletConnectProjectHint: string;
  connectWalletFirstErr: string;
  mobileDappLabel: string;
  internalBalanceLabel: string;
  depositTitle: string;
  depositMinHint: string;
  minTopUpErr: string;
  polPriceUnavailableErr: string;
  polTxSentMsg: string;
  connectSenderWalletErr: string;
  polDepositVerifiedMsg: string;
  verifyDepositBtn: string;
  sendUsdcDepositBtn: string;
  withdrawTitle: string;
  withdrawRangeErr: string;
  invalidPolygonAddressErr: string;
  withdrawQueuedReviewMsg: string;
  withdrawQueuedOkMsg: string;
  requestWithdrawBtn: string;
  ledgerHistoryTitle: string;
  noLedgerRows: string;
  previewTestnetCreditBtn: string;
  disconnectWalletBtn: string;
  vaultTitle: string;
  p2pMarketTab: string;
  p2pOnlyNotice: string;
  p2pWalletBalanceLabel: string;
  p2pTopUpBtn: string;
  sellInMarketBtn: string;
  submitListingBtn: string;
  cancelListingBtn: string;
  buyFromPlayerBtn: string;
  competitiveOnlyBadge: string;
  itemTypeMissile: string;
  itemTypeTank: string;
  itemTypeTroops: string;
  itemTypeToken: string;
  vaultTokenLabel: string;
  emptyVaultText: string;
  emptyMarketText: string;
  sellerLabel: string;
  vaultAuthToSellErr: string;
  vaultMinPriceErr: string;
  vaultListedOkMsg: string;
  vaultCancelledMsg: string;
  marketAuthToBuyErr: string;
  marketInsufficientBalanceErr: string;
  marketPurchasedOkMsg: string;
  tournamentsSectionTitle: string;
  tournamentsMinPlayersRule: string;
  tournamentPanelLabel: string;
  entryFeeLabel: string;
  participantsCountLabel: string;
  prizePoolLabel: string;
  registerTournamentBtn: string;
  registeredBadge: string;
  emptyTournamentsText: string;
  tournamentMaxLabel: string;
  tournamentWinnersLabel: string;
  tournamentInsufficientBalanceErr: string;
  tournamentRegisteredMsg: string;
  hourShort: string;
  minShort: string;
  vaultCompetitiveNotice: string;
  authSignInTab: string;
  authSignUpTab: string;
  authEmailLabel: string;
  authPasswordLabel: string;
  authSignInBtn: string;
  authSignUpBtn: string;
  authSignOutBtn: string;
  hudCommandHeader: string;
  hudDragToMove: string;
  hudDockToSide: string;
  hudExpand: string;
  hudCollapse: string;
  hudAllLandsBtn: string;
  hudAllLandsTitle: string;
  hudToggleLandsViewTitle: string;
  hudWorkerShortage: string;
  hudPopArmyLabel: string;
  hudPopWorkersLabel: string;
  hudPopEffLabel: string;
  hudTensionSkirmish: string;
  hudTensionIntense: string;
  hudTensionTotalWar: string;
  hudArmedMissilePrompt: string;
  hudPlaceMissilePrompt: string;
  hudBuildPlacePrompt: string;
  pwaInstallBtn: string;
  pwaGuideBtn: string;
  pwaModalTitle: string;
  pwaIosStep1: string;
  pwaIosStep2: string;
  pwaAndroidStep1: string;
  pwaAndroidStep2: string;
  pwaAckBtn: string;
  offlineBanner: string;
  systemMarketShopTab: string;
  systemMarketOnlyNotice: string;
  buyToVaultBtn: string;
  systemPurchasedOkMsg: string;
  deployInMatchBtn: string;
  enterTournamentMatchBtn: string;
  resumeTournamentMatchBtn: string;
  replayFreeWinnerBtn: string;
  replayPaidLoserBtn: string;
  registrationWindowLabel: string;
  playWindowLabel: string;
  savedMatchBadge: string;
  vaultSavedSummaryText: string;
  polPriceDbLabel: string;
  vaultAndMarketsHudBtn: string;
  tournamentTimeLeftLabel: string;
  matchAutosavedNotice: string;
  reentryFeeLabel: string;
  winnerFreeReplayBadge: string;
  loserPaidReplayBadge: string;
  tournamentWaitPlayWindowMsg: string;
  vaultDeployedMsg: string;
  emptySystemMarketText: string;
  goToSystemMarketBtn: string;
  donateBtn: string;
  donateModalTitle: string;
  donateSubtitle: string;
  donateAmountPolLabel: string;
  donateNoteLabel: string;
  donateSendBtn: string;
  donateVerifyHashBtn: string;
  donateMinError: string;
  donateSuccessMsg: string;
  recentDonationsTitle: string;
  treasuryNotConfiguredMsg: string;
  burnForDemoBtn: string;
  burnSuccessMsg: string;
  demoVaultTab: string;
  demoVaultEmptyText: string;
  deployInDemoBtn: string;
  saveDemoGameBtn: string;
  demoSavedBadge: string;
  resumeSavedDemoBtn: string;
  savedDemoInfoText: string;
  discardSavedDemoBtn: string;
  withdrawalHistoryTitle: string;
  withdrawalEmptyHistory: string;
  systemDbPricePending: string;
}

const FA: TranslationBundle = {
  brandTitle: 'رندور · Randor RTS',
  brandSubtitle: 'RANDOR · 2D REAL-TIME STRATEGY',
  breathingTag: 'توسعه و استراتژی فوری',
  hardTag: 'درجه سختی ثابت: سخت · جنگ آزاد',
  platformTag: 'موبایل و وب',
  languageSelectorLabel: 'زبان بازی:',
  chooseFlag: 'انتخاب پرچم قلعه و پادگان:',
  dynamicWorldHint: 'زمین، استراتژی دشمنان و اقتصاد هر نبرد تغییر می‌کند',
  difficultyTitle: 'درجه سختی و مقیاس نبرد:',
  diffNormal: 'متعادل',
  diffHard: 'سخت',
  diffBrutal: 'بسیار سخت',
  demoHeading: 'تنظیمات نبرد تک‌نفره',
  demoBadge: 'اقتصاد سنگین ($110,000 تانک)',
  demoDesc:
    'تانک $110,000 و نیروها $2,500 تا $14,000 قیمت دارند. دیوار ۳بعدی، سنگر جبهه، موشک‌های بالستیک، دیپلماسی و تجارت آزاد در دسترس است.',
  demoUsernameLabel: 'نام کاربری فرمانده',
  usernameGateDesc:
    'این نام کاربری به‌صورت دائمی ذخیره می‌شود، در کیف پول نمایش داده خواهد شد و هنگام اتصال کیف پول در حساب سرور ثبت می‌گردد.',
  usernameGateSubmit: 'ذخیره نام کاربری و ورود به منو',
  usernameInvalidMin: 'لطفاً یک نام کاربری معتبر (حداقل ۲ کاراکتر) وارد کنید.',
  usernameInvalidGeneric: 'نام کاربری نامعتبر است.',
  demoEnemyLabel: 'تعداد قلعه‌های دشمن (۱ تا ۵ · حداکثر ۶ نفر)',
  enemyCountRangeError: 'تعداد دشمنان باید عددی بین ۱ تا {max} باشد.',
  startDemoBtn: 'شروع نبرد',
  water: 'آب',
  wheat: 'گندم',
  wood: 'چوب',
  stone: 'سنگ',
  army: 'ارتش',
  enemiesLabel: 'دشمن',
  gameDollarsLabel: 'دلار بازی',
  timeLabel: 'زمان',
  house: 'خانه',
  apartment: 'برج',
  barracks: 'پادگان',
  farm: 'مزرعه',
  quarry: 'کارگاه',
  wall: 'دیوار ۳بعدی',
  trench: 'سنگر جبهه',
  demolishBtn: 'تخریب سازه',
  missile1: 'موشک تاکتیکی ۱',
  missile2: 'موشک بالستیک ۲',
  missile3: 'موشک قاره‌پیمای ۳',
  missilesLabel: 'موشک‌ها',
  populationLabel: 'جمعیت',
  transferToAllyBtn: 'اعزام به پایگاه هم‌پیمان',
  kmLabel: 'ک‌م',
  rifleSquare: 'تفنگدار',
  rifleDiamond: 'تکاور',
  rifleScout: 'پیشرو',
  rifleElite: 'گارد',
  bomber: 'توپ‌انداز',
  flagBearer: 'پرچمدار',
  tank: 'تانک',
  territoryAreaLabel: 'متراژ',
  selectAllArmy: 'کل ارتش [Ctrl+A]',
  cancelBuild: 'لغو ساخت',
  diplomacyBtn: 'صلح و پیمان',
  marketBtn: 'بازار منابع',
  diplomacyTitle: 'دیپلماسی، صلح زمان‌دار و هم‌پیمانی',
  marketTitle: 'بازار آزاد منابع',
  timedPeace: 'صلح زمان‌دار (۱ تا ۱۰ دقیقه)',
  permanentAlliance: 'پیمان هم‌پیمانی دائمی',
  breakPact: 'فسخ قرارداد',
  peaceMinutes: 'مدت صلح (دقیقه)',
  signPeaceBtn: 'امضای صلح',
  signAllianceBtn: 'بستن پیمان دائمی',
  statusWar: 'در حال جنگ',
  statusPeace: 'صلح فعال',
  statusAlliance: 'هم‌پیمان دائمی',
  statusDefeated: 'قلعه محو شد',
  diplomacyLockedNotice:
    'تنها ۲ فرمانده در میدان نبرد باقی مانده‌اند! تمامی پیمان‌ها به‌طور کامل فسخ شدند و تا پیروزی یک نفر، امکان عقد قرارداد جدید وجود ندارد.',
  systemMarketTab: 'معامله با سیستم',
  sellBtn: 'فروش به سیستم',
  buyBtn: 'خرید از سیستم',
  quantityLabel: 'تعداد',
  pauseTitle: 'نبرد متوقف شد',
  resumeBtn: 'ادامه نبرد',
  restartBtn: 'شروع مجدد نقشه',
  backToTitleBtn: 'بازگشت به منوی اصلی',
  victoryTitle: 'پیروزی کامل رندور!',
  defeatTitle: 'قلعه شما سقوط کرد',
  playAgainBtn: 'نبرد مجدد',
  controlsHint: 'موبایل: لمس و کشیدن / دو انگشت بزرگنمایی · دسکتاپ: WASD یا ماوس · P: توقف',
  tabBuild: 'ساخت‌وساز',
  tabArmy: 'پادگان',
  tabTactics: 'فرماندهی',
  tabDiplomacy: 'صلح',
  tabMarket: 'بازار',
  myCastle: 'قلعه من',
  toolCommand: 'فرمان',
  toolPan: 'نقشه',
  plantedFlag: 'پرچم ثابت',
  plantFlagBtn: 'کاشت پرچم (تثبیت متراژ)',
  buildCastleFromFlagBtn: 'ساخت قلعه',
  flagBearerSelectedLabel: 'پرچمدار',
  freeLabel: 'رایگان',
  walletBtn: 'کیف پول',
  vaultBtn: 'مخزن',
  tournamentsBtn: 'مسابقات',
  walletModalTitle: 'حساب کیف پول ارز دیجیتال و موجودی دلاری ($)',
  walletOnlyTitle: 'ورود و ساخت حساب فقط با کیف پول ارز دیجیتال',
  walletOnlyDesc:
    'ایجاد حساب کاربری و ورود به بخش مسابقه‌ای تنها با اتصال کیف پول Polygon (تراست ولت، متاماسک یا ولت‌کانکت) همراه با نام کاربری فرمانده انجام می‌شود.',
  connectMetaMask: 'متاماسک',
  connectTrustWallet: 'تراست ولت',
  connectWalletConnect: 'ولت‌کانکت',
  walletConnectedMsg: 'اتصال کیف پول و ثبت حساب با نام کاربری در سرور تایید شد.',
  walletLinkedMsg: 'کیف پول دیجیتال و نام کاربری با امضای رمزنگاری‌شده به حساب سرور متصل شد.',
  walletNotDetectedMsg:
    'کیف پول مورد نظر در مرورگر شناسایی نشد. افزونه کیف پول را نصب کنید یا در موبایل از لینک مستقیم اپلیکیشن استفاده نمایید.',
  walletConnectProjectHint:
    'برای اسکن QR ولت‌کانکت، شناسه پروژه WalletConnect را وارد کنید یا از افزونه تراست ولت / متاماسک استفاده کنید.',
  connectWalletFirstErr: 'ابتدا یکی از کیف پول‌های تراست ولت، متاماسک یا ولت‌کانکت را متصل کنید.',
  mobileDappLabel: 'اپ موبایل',
  internalBalanceLabel: 'موجودی کیف پول بازی (دلار آمریکا)',
  depositTitle: 'خرید دلار ($) با پولیگان (POL)',
  depositMinHint:
    'خرید دلار فقط با توکن بومی Polygon (POL) و محاسبه با قیمت لحظه‌ای به آدرس خزانه انجام می‌شود.',
  minTopUpErr: 'حداقل مبلغ خرید دلار ۱ دلار است.',
  polPriceUnavailableErr: 'قیمت لحظه‌ای POL در دسترس نیست. دکمه بروزرسانی قیمت را بزنید.',
  polTxSentMsg: 'تراکنش {pol} POL به آدرس خزانه ارسال شد! پس از ۵ تایید شبکه پالیگان، دکمه تایید را بزنید.',
  connectSenderWalletErr: 'ابتدا کیف پول فرستنده تراکنش را متصل نمایید.',
  polDepositVerifiedMsg: 'واریز {pol} POL روی شبکه پالیگان تایید و معادل دلاری به کیف پول اضافه شد.',
  verifyDepositBtn: 'ثبت و تایید تراکنش POL',
  sendUsdcDepositBtn: 'پرداخت با POL روی پالیگان',
  withdrawTitle: 'برداشت جایزه ($5 تا $2,000 در روز)',
  withdrawRangeErr: 'مبلغ برداشت باید بین $5 تا $2,000 باشد.',
  invalidPolygonAddressErr: 'لطفاً آدرس مقصد معتبر پالیگان (0x...) وارد کنید.',
  withdrawQueuedReviewMsg: 'درخواست برداشت با بررسی امنیتی ۶ ساعته ثبت شد.',
  withdrawQueuedOkMsg: 'درخواست برداشت با موفقیت ثبت و از موجودی کسر شد.',
  requestWithdrawBtn: 'ثبت درخواست برداشت',
  ledgerHistoryTitle: 'دفتر کل تراکنش‌ها',
  noLedgerRows: 'تراکنشی ثبت نشده است.',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'قطع اتصال کیف پول',
  vaultTitle: 'مخزن آیتم‌های مسابقه‌ای',
  p2pMarketTab: 'مارکت بازیکنان (P2P)',
  p2pOnlyNotice:
    'خرید درون‌برنامه‌ای مارکت مستقیماً از موجودی کیف پول دلاری ($) شما کسر می‌شود و از بازار منابع داخل بازی دمو کاملاً مجزا است.',
  p2pWalletBalanceLabel: 'موجودی کیف پول دلاری ($)',
  p2pTopUpBtn: 'شارژ کیف پول',
  sellInMarketBtn: 'انتقال به مارکت برای فروش',
  submitListingBtn: 'ثبت آگهی فروش ($)',
  cancelListingBtn: 'لغو فروش',
  buyFromPlayerBtn: 'خرید درون‌برنامه‌ای از کیف پول',
  competitiveOnlyBadge: 'ویژه مسابقات رسمی',
  itemTypeMissile: 'موشک بالستیک',
  itemTypeTank: 'تانک زرهی',
  itemTypeTroops: 'نیروی نظامی',
  itemTypeToken: 'توکن بازی',
  vaultTokenLabel: 'توکن رندور',
  emptyVaultText: 'موجودی این آیتم در مخزن ۰ است.',
  emptyMarketText: 'در حال حاضر هیچ آیتمی توسط بازیکنان در مارکت برای فروش ثبت نشده است.',
  sellerLabel: 'فروشنده',
  vaultAuthToSellErr: 'برای انتقال و ثبت آگهی فروش در مارکت، ابتدا کیف پول خود را متصل کنید.',
  vaultMinPriceErr: 'قیمت فروش باید حداقل $1 باشد.',
  vaultListedOkMsg: 'آیتم از مخزن به مارکت منتقل و برای فروش ثبت شد.',
  vaultCancelledMsg: 'آگهی فروش لغو شد و آیتم به مخزن بازگشت.',
  marketAuthToBuyErr: 'برای خرید از مارکت، ابتدا کیف پول خود را از بخش «کیف پول» متصل و شارژ کنید.',
  marketInsufficientBalanceErr:
    'موجودی کیف پول دلاری ({balance}) برای خرید این آیتم ({price}) کافی نیست.',
  marketPurchasedOkMsg: 'خرید «{title}» با کسر از کیف پول انجام شد و به مخزن شما منتقل گردید.',
  tournamentsSectionTitle: 'مسابقات رسمی رندور',
  tournamentsMinPlayersRule:
    'تمامی مسابقات دارای زمان ثبت‌نام و زمان بازی (۴ ساعت تا چند روز) هستند. برندگان بدون هزینه مجدد بازی می‌کنند و بازندگان با پرداخت هزینه ورودی مجدد وارد می‌شوند؛ در هر دو حالت نیروها، تانک‌ها، موشک‌ها و سکه‌های باقیمانده در مخزن ذخیره می‌شود.',
  tournamentPanelLabel: 'مسابقه',
  entryFeeLabel: 'ورودی',
  participantsCountLabel: 'شرکت‌کنندگان',
  prizePoolLabel: 'مجموع جوایز',
  registerTournamentBtn: 'پرداخت ورودی و ثبت‌نام',
  registeredBadge: 'ثبت‌نام شده',
  emptyTournamentsText: 'در حال حاضر هیچ مسابقه‌ای در سرور تعریف نشده است.',
  tournamentMaxLabel: 'سقف',
  tournamentWinnersLabel: 'برنده',
  tournamentInsufficientBalanceErr:
    'موجودی کیف پول ({balance}) برای ورودی {fee} کافی نیست. لطفاً کیف پول را با POL شارژ کنید.',
  tournamentRegisteredMsg:
    'ثبت‌نام شما در «{title}» انجام شد. در صورت نرسیدن به حداقل {min} شرکت‌کننده تا پایان مهلت، وجه به‌صورت خودکار برمی‌گردد.',
  hourShort: 'س',
  minShort: 'د',
  vaultCompetitiveNotice:
    'تمامی آیتم‌های مخزن به‌صورت مجزا نمایش داده می‌شوند، پیش‌فرض ۰ هستند و منحصراً برای مسابقات کاربرد دارند (در دمو استفاده نمی‌شوند).',
  authSignInTab: 'ورود',
  authSignUpTab: 'ثبت‌نام',
  authEmailLabel: 'ایمیل',
  authPasswordLabel: 'رمز عبور',
  authSignInBtn: 'ورود',
  authSignUpBtn: 'ساخت حساب',
  authSignOutBtn: 'خروج از حساب',
  hudCommandHeader: 'منوی فرماندهی',
  hudDragToMove: 'بکشید و جابه‌جا کنید',
  hudDockToSide: 'بازگشت به کنار صفحه',
  hudExpand: 'باز کردن',
  hudCollapse: 'جمع کردن',
  hudAllLandsBtn: 'همه زمین‌ها',
  hudAllLandsTitle: 'نمایش همه زمین‌های خودی [F]',
  hudToggleLandsViewTitle: 'نمایش/بازگشت نمای کل زمین‌های خودی برای ساخت‌وساز',
  hudWorkerShortage: 'کمبود جمعیت کارگر',
  hudPopArmyLabel: 'نظامی',
  hudPopWorkersLabel: 'کارگر مزرعه/کارگاه',
  hudPopEffLabel: 'بازده نیروی کار',
  hudTensionSkirmish: 'I · درگیری مرزی',
  hudTensionIntense: 'II · تنش شدید',
  hudTensionTotalWar: 'III · جنگ تمام‌عیار',
  hudArmedMissilePrompt: '{label} آماده شلیک ({range} {km})',
  hudPlaceMissilePrompt: '{label} → داخل قلمرو کلیک کنید',
  hudBuildPlacePrompt: 'ساخت {label} → روی زمین کلیک کنید',
  pwaInstallBtn: 'نصب اپ اندروید / وب',
  pwaGuideBtn: 'نصب روی اندروید / موبایل',
  pwaModalTitle: 'نصب نسخه موبایل (Android / iOS)',
  pwaIosStep1: '۱. در مرورگر Safari دکمه Share را بزنید.',
  pwaIosStep2: '۲. گزینه Add to Home Screen را انتخاب کنید تا بازی به‌صورت تمام‌صفحه نصب شود.',
  pwaAndroidStep1: '۱. در مرورگر Chrome اندروید منوی سه‌نقطه بالا را باز کنید.',
  pwaAndroidStep2:
    '۲. گزینه Install App یا Add to Home screen را بزنید تا بازی با پشتیبانی آفلاین حالت دمو نصب شود.',
  pwaAckBtn: 'متوجه شدم',
  offlineBanner: 'حالت آفلاین — بخش دمو فعال است',
  systemMarketShopTab: 'بازار سیستم',
  systemMarketOnlyNotice:
    'خرید از بازار سیستم با دلار کیف پول و بر اساس قیمت‌گذاری سرور انجام شده و بلافاصله به مخزن شما اضافه می‌شود.',
  buyToVaultBtn: 'خرید و انتقال به مخزن',
  systemPurchasedOkMsg: '«{title}» خریداری شد و به مخزن شما منتقل گردید.',
  deployInMatchBtn: 'استفاده در نبرد',
  enterTournamentMatchBtn: 'ورود به نبرد مسابقه',
  resumeTournamentMatchBtn: 'ادامه نبرد ذخیره‌شده',
  replayFreeWinnerBtn: 'بازی مجدد (رایگان برای برنده)',
  replayPaidLoserBtn: 'بازی مجدد با هزینه ورودی مجدد',
  registrationWindowLabel: 'مهلت ثبت‌نام',
  playWindowLabel: 'زمان بازی',
  savedMatchBadge: 'نبرد ذخیره‌شده',
  vaultSavedSummaryText:
    'تمام نیروهای زنده، تانک‌ها، موشک‌ها و سکه‌های باقیمانده شما در مخزن ذخیره شدند!',
  polPriceDbLabel: 'نرخ پولیگان (دیتابیس)',
  vaultAndMarketsHudBtn: 'مخزن / بازار',
  tournamentTimeLeftLabel: 'زمان مسابقه',
  matchAutosavedNotice:
    'پیشرفت نبرد مسابقه‌ای شما به‌صورت خودکار ذخیره می‌شود و با بازگشت همه چیز سر جایش است.',
  reentryFeeLabel: 'ورودی مجدد بازنده',
  winnerFreeReplayBadge: 'برنده · بازی مجدد رایگان',
  loserPaidReplayBadge: 'بازنده · نیازمند ورودی مجدد',
  tournamentWaitPlayWindowMsg: 'شروع بازی پس از پایان مهلت ثبت‌نام',
  vaultDeployedMsg: '«{title}» از مخزن در میدان نبرد فعال شد.',
  emptySystemMarketText: 'در حال حاضر هیچ آیتم یا قیمتی در بازار سیستم در دیتابیس تعریف نشده است.',
  goToSystemMarketBtn: 'خرید از بازار سیستم (مخزن)',
  donateBtn: 'حمایت مالی (۱۰+ POL)',
  donateModalTitle: 'حمایت مالی از بازی (شبکه پولیگان)',
  donateSubtitle: 'با اتصال کیف پول دیجیتال خود روی شبکه Polygon، حداقل ۱۰ POL یا بیشتر به آدرس دریافت ثبت‌شده در دیتابیس اهدا کنید.',
  donateAmountPolLabel: 'مقدار اهدایی (حداقل ۱۰ POL)',
  donateNoteLabel: 'یادداشت (اختیاری)',
  donateSendBtn: 'اتصال و پرداخت دونیت با کیف پول',
  donateVerifyHashBtn: 'ثبت و تایید تراکنش دونیت',
  donateMinError: 'حداقل مبلغ حمایت مالی ۱۰ POL است.',
  donateSuccessMsg: 'سپاس! تراکنش دونیت شما ({pol} POL) تایید و در دیتابیس ثبت شد.',
  recentDonationsTitle: 'آخرین حمایت‌های ثبت‌شده',
  treasuryNotConfiguredMsg: 'آدرس کیف پول دریافت‌کننده پولیگان هنوز در دیتابیس تنظیم نشده است.',
  burnForDemoBtn: 'سوزاندن برای دمو',
  burnSuccessMsg: 'آیتم با موفقیت سوزانده شد و به مخزن دمو منتقل گردید!',
  demoVaultTab: 'مخزن دمو',
  demoVaultEmptyText: 'مخزن دمو خالی است. برای استفاده از آیتم‌ها در بازی دمو، ابتدا آن‌ها را از مخزن اصلی بسوزانید.',
  deployInDemoBtn: 'استفاده در دمو',
  saveDemoGameBtn: 'ذخیره بازی',
  demoSavedBadge: 'بازی ذخیره شد!',
  resumeSavedDemoBtn: 'ادامه نبرد ذخیره شده دمو',
  savedDemoInfoText: 'نبرد ذخیره‌شده · {enemies} دشمن · زمان {time}',
  discardSavedDemoBtn: 'حذف ذخیره',
  withdrawalHistoryTitle: 'تاریخچه درخواست‌های برداشت وجه',
  withdrawalEmptyHistory: 'هنوز درخواست برداشتی ثبت نشده است.',
  systemDbPricePending: 'در انتظار قیمت دیتابیس',
};

const EN: TranslationBundle = {
  brandTitle: 'Randor · 2D RTS',
  brandSubtitle: 'RANDOR · 2D REAL-TIME STRATEGY',
  breathingTag: 'Economy & Strategy',
  hardTag: 'Fixed Hard · Free-for-All',
  platformTag: 'Mobile & Web',
  languageSelectorLabel: 'Language:',
  chooseFlag: 'Commander Crest & Flag:',
  dynamicWorldHint: 'Terrain, AI strategies & economy shift every battle',
  difficultyTitle: 'Difficulty & Scale:',
  diffNormal: 'Normal',
  diffHard: 'Hard',
  diffBrutal: 'Brutal',
  demoHeading: 'Single-Player Battle Setup',
  demoBadge: 'Heavy Economy ($110,000 Tank)',
  demoDesc:
    'Tanks cost $110,000 and troops cost $2,500–$14,000. Build 3D walls, sandbag trenches, launch strategic missiles, and trade resources freely.',
  demoUsernameLabel: 'Commander Username',
  usernameGateDesc:
    'This username is saved permanently, shown in your Wallet, and synced with your crypto wallet in your Arena account.',
  usernameGateSubmit: 'Save Username & Enter Menu',
  usernameInvalidMin: 'Please enter a valid username (at least 2 characters).',
  usernameInvalidGeneric: 'Invalid username.',
  demoEnemyLabel: 'Enemy Castles (1 to 5 · Max 6 Players)',
  enemyCountRangeError: 'Enemy count must be between 1 and {max}.',
  startDemoBtn: 'Start Battle',
  water: 'Water',
  wheat: 'Wheat',
  wood: 'Wood',
  stone: 'Stone',
  army: 'Army',
  enemiesLabel: 'Rivals',
  gameDollarsLabel: 'Game $',
  timeLabel: 'Time',
  house: 'House',
  apartment: 'Tower',
  barracks: 'Barracks',
  farm: 'Farm',
  quarry: 'Quarry',
  wall: '3D Wall',
  trench: 'Trench',
  demolishBtn: 'Demolish',
  missile1: 'Tactical Missile I',
  missile2: 'Ballistic Missile II',
  missile3: 'Strategic ICBM III',
  missilesLabel: 'Missiles',
  populationLabel: 'Pop',
  transferToAllyBtn: 'Send to Ally Base',
  kmLabel: 'km',
  rifleSquare: 'Rifle',
  rifleDiamond: 'Ranger',
  rifleScout: 'Scout',
  rifleElite: 'Guard',
  bomber: 'Bomber',
  flagBearer: 'Flag Bearer',
  tank: 'Tank',
  territoryAreaLabel: 'Land',
  selectAllArmy: 'All Army [Ctrl+A]',
  cancelBuild: 'Cancel',
  diplomacyBtn: 'Diplomacy',
  marketBtn: 'Market',
  diplomacyTitle: 'Diplomacy, Timed Peace & Permanent Alliances',
  marketTitle: 'Resource Market',
  timedPeace: 'Timed Peace (1–10 min)',
  permanentAlliance: 'Permanent Alliance',
  breakPact: 'Break Pact',
  peaceMinutes: 'Duration (min)',
  signPeaceBtn: 'Sign Peace',
  signAllianceBtn: 'Form Alliance',
  statusWar: 'At War',
  statusPeace: 'Peace Pact',
  statusAlliance: 'Allied',
  statusDefeated: 'Vanished',
  diplomacyLockedNotice:
    'Final Duel (2 Survivors Left): All treaties are completely dissolved and new pacts are locked until 1 commander remains.',
  systemMarketTab: 'System Exchange',
  sellBtn: 'Sell to System',
  buyBtn: 'Buy from System',
  quantityLabel: 'Qty',
  pauseTitle: 'Match Paused',
  resumeBtn: 'Resume',
  restartBtn: 'New Procedural Map',
  backToTitleBtn: 'Main Menu',
  victoryTitle: 'Randor Total Victory!',
  defeatTitle: 'Your Castle Fell',
  playAgainBtn: 'Play Again',
  controlsHint: 'Mobile: Drag / Pinch Zoom · Desktop: WASD or Mouse · P: Pause',
  tabBuild: 'Build',
  tabArmy: 'Army',
  tabTactics: 'Tactics',
  tabDiplomacy: 'Peace',
  tabMarket: 'Market',
  myCastle: 'My Castle',
  toolCommand: 'Order',
  toolPan: 'Pan',
  plantedFlag: 'Planted Flag',
  plantFlagBtn: 'Plant Flag (Lock Land)',
  buildCastleFromFlagBtn: 'Build Castle',
  flagBearerSelectedLabel: 'Flag Bearer',
  freeLabel: 'Free',
  walletBtn: 'Wallet',
  vaultBtn: 'Vault',
  tournamentsBtn: 'Tournaments',
  walletModalTitle: 'Web3 Wallet Account & USD ($) Balance',
  walletOnlyTitle: 'Wallet-Only Account Sign In & Registration',
  walletOnlyDesc:
    'Accounts are created and accessed strictly by connecting a Polygon Web3 wallet (Trust Wallet, MetaMask, or WalletConnect) paired with your Commander Username.',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: 'Wallet connected and username synced with the server.',
  walletLinkedMsg: 'Web3 wallet & username cryptographically linked to your account.',
  walletNotDetectedMsg:
    'Selected Web3 wallet was not detected in this browser. Install the extension or open the mobile DApp link.',
  walletConnectProjectHint:
    'Enter a WalletConnect Project ID for QR pairing, or connect via Trust Wallet / MetaMask.',
  connectWalletFirstErr: 'Connect Trust Wallet, MetaMask, or WalletConnect first.',
  mobileDappLabel: 'Mobile DApp',
  internalBalanceLabel: 'In-Game USD Balance ($)',
  depositTitle: 'Buy USD ($) with Polygon (POL)',
  depositMinHint:
    'USD top-ups run strictly on Polygon Mainnet using native POL at the live POL/USD rate.',
  minTopUpErr: 'Minimum USD top-up is $1.00.',
  polPriceUnavailableErr: 'Live POL/USD price unavailable. Please refresh the POL rate first.',
  polTxSentMsg: 'Sent {pol} POL to treasury! Click Verify POL Deposit TxHash once confirmed on Polygon.',
  connectSenderWalletErr: 'Connect the sender Polygon wallet first.',
  polDepositVerifiedMsg: 'Polygon {pol} POL deposit verified on-chain and USD credited.',
  verifyDepositBtn: 'Verify POL Deposit TxHash',
  sendUsdcDepositBtn: 'Pay with Polygon POL',
  withdrawTitle: 'Withdraw ($5–$2,000 / day)',
  withdrawRangeErr: 'Withdrawal must be between $5 and $2,000.',
  invalidPolygonAddressErr: 'Enter a valid 0x Polygon destination address.',
  withdrawQueuedReviewMsg: 'Withdrawal queued with 6-hour security review.',
  withdrawQueuedOkMsg: 'Withdrawal queued successfully.',
  requestWithdrawBtn: 'Request Withdrawal',
  ledgerHistoryTitle: 'Append-Only Ledger',
  noLedgerRows: 'No ledger transactions yet.',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'Disconnect Wallet',
  vaultTitle: 'Competitive Vault',
  p2pMarketTab: 'Player Market (P2P)',
  p2pOnlyNotice:
    'In-app marketplace purchases deduct directly from your USD Wallet balance and remain strictly separate from Demo system trading.',
  p2pWalletBalanceLabel: 'USD Wallet Balance',
  p2pTopUpBtn: 'Top Up Wallet',
  sellInMarketBtn: 'Transfer to Market',
  submitListingBtn: 'Post Listing ($)',
  cancelListingBtn: 'Cancel Listing',
  buyFromPlayerBtn: 'Buy with USD Wallet',
  competitiveOnlyBadge: 'Competitive Only',
  itemTypeMissile: 'Ballistic Missile',
  itemTypeTank: 'Armored Tank',
  itemTypeTroops: 'Combat Unit',
  itemTypeToken: 'Game Token',
  vaultTokenLabel: 'Randor Token',
  emptyVaultText: 'Owned quantity for this item is currently 0.',
  emptyMarketText: 'No active player listings in the P2P marketplace right now.',
  sellerLabel: 'Seller',
  vaultAuthToSellErr: 'Connect your Web3 wallet first to transfer and list items on the Marketplace.',
  vaultMinPriceErr: 'Listing price must be at least $1.00.',
  vaultListedOkMsg: 'Item transferred to the P2P Marketplace for sale.',
  vaultCancelledMsg: 'Listing cancelled and item returned to your Vault.',
  marketAuthToBuyErr: 'Connect your Wallet and fund your USD balance before purchasing items.',
  marketInsufficientBalanceErr:
    'Insufficient USD Wallet balance ({balance}) for this item ({price}).',
  marketPurchasedOkMsg: 'Purchased "{title}" from your USD Wallet — transferred to your Vault.',
  tournamentsSectionTitle: 'Official Randor Tournaments',
  tournamentsMinPlayersRule:
    'Tournaments have timed registration & play windows (4h to multiple days). Winners replay free; losers pay a server-configured re-entry fee. Remaining troops, tanks, missiles & coins are saved to Vault.',
  tournamentPanelLabel: 'Tournament',
  entryFeeLabel: 'Entry Fee',
  participantsCountLabel: 'Participants',
  prizePoolLabel: 'Prize Pool',
  registerTournamentBtn: 'Pay Entry & Join',
  registeredBadge: 'Registered',
  emptyTournamentsText: 'No tournaments are currently open.',
  tournamentMaxLabel: 'max',
  tournamentWinnersLabel: 'winners',
  tournamentInsufficientBalanceErr: 'Insufficient wallet balance ({balance}) for {fee} entry.',
  tournamentRegisteredMsg:
    'Registered in "{title}". Entry refunds automatically if fewer than {min} participants join.',
  hourShort: 'h',
  minShort: 'm',
  vaultCompetitiveNotice:
    'Each competitive item has its own individual slot defaulting to 0 and is valid only in Competitive mode (never usable in Demo).',
  authSignInTab: 'Sign In',
  authSignUpTab: 'Sign Up',
  authEmailLabel: 'Email',
  authPasswordLabel: 'Password',
  authSignInBtn: 'Sign In',
  authSignUpBtn: 'Create Account',
  authSignOutBtn: 'Sign Out',
  hudCommandHeader: 'Command',
  hudDragToMove: 'Drag to move',
  hudDockToSide: 'Dock to side',
  hudExpand: 'Expand',
  hudCollapse: 'Collapse',
  hudAllLandsBtn: 'All Lands',
  hudAllLandsTitle: 'Fit All Own Lands [F]',
  hudToggleLandsViewTitle: 'Toggle full own territory view for building',
  hudWorkerShortage: 'Worker shortage',
  hudPopArmyLabel: 'Army',
  hudPopWorkersLabel: 'Workers',
  hudPopEffLabel: 'Efficiency',
  hudTensionSkirmish: 'I · Skirmish',
  hudTensionIntense: 'II · Intense',
  hudTensionTotalWar: 'III · Total War',
  hudArmedMissilePrompt: '{label} armed ({range} {km})',
  hudPlaceMissilePrompt: '{label} → Place inside territory',
  hudBuildPlacePrompt: 'Build {label} → Click / Tap map',
  pwaInstallBtn: 'Install Android / Web App',
  pwaGuideBtn: 'Install on Mobile',
  pwaModalTitle: 'Install Mobile Version (Android / iOS)',
  pwaIosStep1: '1. Tap Share in Safari.',
  pwaIosStep2: '2. Choose Add to Home Screen to launch fullscreen.',
  pwaAndroidStep1: '1. Open the top-right Chrome menu on Android.',
  pwaAndroidStep2: '2. Tap Install App or Add to Home screen for offline Demo support.',
  pwaAckBtn: 'Got it',
  offlineBanner: 'Offline Mode — Demo mode active',
  systemMarketShopTab: 'System Market',
  systemMarketOnlyNotice:
    'Buy missiles, troops, tanks & game coin packs with your USD Wallet at server-configured prices. Purchases go straight to your Vault.',
  buyToVaultBtn: 'Buy to Vault',
  systemPurchasedOkMsg: 'Purchased "{title}" from System Market — added to your Vault.',
  deployInMatchBtn: 'Deploy in Match',
  enterTournamentMatchBtn: 'Enter Tournament Match',
  resumeTournamentMatchBtn: 'Resume Saved Match',
  replayFreeWinnerBtn: 'Play Again (Winner Free)',
  replayPaidLoserBtn: 'Play Again (Pay Re-entry)',
  registrationWindowLabel: 'Registration',
  playWindowLabel: 'Play Window',
  savedMatchBadge: 'Saved Match',
  vaultSavedSummaryText:
    'All surviving troops, tanks, missiles, and coins have been saved to your Vault!',
  polPriceDbLabel: 'POL/USD (DB Rate)',
  vaultAndMarketsHudBtn: 'Vault / Markets',
  tournamentTimeLeftLabel: 'Match Window',
  matchAutosavedNotice:
    'Your tournament match progress auto-saves continuously so you can resume right where you left off.',
  reentryFeeLabel: 'Re-entry',
  winnerFreeReplayBadge: 'Winner · Free Replay',
  loserPaidReplayBadge: 'Loser · Re-entry Fee Required',
  tournamentWaitPlayWindowMsg: 'Match opens when registration ends',
  vaultDeployedMsg: 'Deployed "{title}" from Vault into battle!',
  emptySystemMarketText: 'No system market items or database prices are configured yet.',
  goToSystemMarketBtn: 'Buy from System Market',
  donateBtn: 'Donate (10+ POL)',
  donateModalTitle: 'Support Randor · Polygon Donation',
  donateSubtitle: 'Connect your Polygon wallet and send 10 POL or more directly to the DB-configured receiving wallet.',
  donateAmountPolLabel: 'Donation Amount (Min 10 POL)',
  donateNoteLabel: 'Note (optional)',
  donateSendBtn: 'Send Polygon Donation',
  donateVerifyHashBtn: 'Verify Donation TxHash',
  donateMinError: 'Minimum donation is 10 POL.',
  donateSuccessMsg: 'Thank you! Verified donation of {pol} POL recorded in database.',
  recentDonationsTitle: 'Recent Verified Donations',
  treasuryNotConfiguredMsg: 'Polygon receiving wallet address is not yet configured in the database.',
  burnForDemoBtn: 'Burn to Demo Vault',
  burnSuccessMsg: 'Item burned and transferred to Demo Vault!',
  demoVaultTab: 'Demo Vault',
  demoVaultEmptyText: 'Demo Vault is empty. Burn an item from your main Vault to transfer and use it in Demo battles.',
  deployInDemoBtn: 'Deploy in Demo',
  saveDemoGameBtn: 'Save Game',
  demoSavedBadge: 'Game Saved!',
  resumeSavedDemoBtn: 'Resume Saved Demo Battle',
  savedDemoInfoText: 'Saved battle · {enemies} enemies · {time}',
  discardSavedDemoBtn: 'Discard Save',
  withdrawalHistoryTitle: 'Withdrawal Requests History',
  withdrawalEmptyHistory: 'No withdrawal requests submitted yet.',
  systemDbPricePending: 'DB price pending',
};

const RU: TranslationBundle = {
  brandTitle: 'Randor · Стратегия 2D',
  brandSubtitle: 'RANDOR · 2D RTS',
  breathingTag: 'Экономика и стратегия',
  hardTag: 'Фикс. сложность: Сложно · Каждый за себя',
  platformTag: 'Телефон и ПК',
  languageSelectorLabel: 'Язык:',
  chooseFlag: 'Знамя командира:',
  dynamicWorldHint: 'Карта, стратегии врагов и экономика меняются каждый бой',
  difficultyTitle: 'Сложность:',
  diffNormal: 'Обычная',
  diffHard: 'Сложная',
  diffBrutal: 'Брутальная',
  demoHeading: 'Настройка одиночного боя',
  demoBadge: 'Танк $110,000',
  demoDesc:
    'Танк $110,000, войска $2,500–$14,000. Стройте 3D-стены, окопы, запускайте ракеты и свободно торгуйте ресурсами.',
  demoUsernameLabel: 'Имя командира',
  usernameGateDesc:
    'Это имя сохраняется навсегда, отображается в Кошельке и привязывается к адресу криптокошелька на сервере.',
  usernameGateSubmit: 'Сохранить имя и войти в меню',
  usernameInvalidMin: 'Введите корректное имя (минимум 2 символа).',
  usernameInvalidGeneric: 'Недопустимое имя.',
  demoEnemyLabel: 'Замки врагов (1–5 · макс. 6)',
  enemyCountRangeError: 'Число врагов должно быть от 1 до {max}.',
  startDemoBtn: 'Начать бой',
  water: 'Вода',
  wheat: 'Зерно',
  wood: 'Дерево',
  stone: 'Камень',
  army: 'Армия',
  enemiesLabel: 'Враги',
  gameDollarsLabel: 'Игр. $',
  timeLabel: 'Время',
  house: 'Дом',
  apartment: 'Башня',
  barracks: 'Казарма',
  farm: 'Ферма',
  quarry: 'Карьер',
  wall: 'Стена 3D',
  trench: 'Окоп',
  demolishBtn: 'Снести',
  missile1: 'Ракета 1',
  missile2: 'Баллистическая ракета 2',
  missile3: 'МБР 3',
  missilesLabel: 'Ракеты',
  populationLabel: 'Насел.',
  transferToAllyBtn: 'Передать союзнику',
  kmLabel: 'км',
  rifleSquare: 'Стрелок',
  rifleDiamond: 'Снайпер',
  rifleScout: 'Разведчик',
  rifleElite: 'Гвардия',
  bomber: 'Бомбардир',
  flagBearer: 'Знаменосец',
  tank: 'Танк',
  territoryAreaLabel: 'Земля',
  selectAllArmy: 'Вся армия [Ctrl+A]',
  cancelBuild: 'Отмена',
  diplomacyBtn: 'Мир / Союз',
  marketBtn: 'Рынок',
  diplomacyTitle: 'Дипломатия, мир до 10 мин и союз',
  marketTitle: 'Рынок ресурсов',
  timedPeace: 'Временный мир (1–10 мин)',
  permanentAlliance: 'Постоянный союз',
  breakPact: 'Расторгнуть',
  peaceMinutes: 'Минут',
  signPeaceBtn: 'Заключить мир',
  signAllianceBtn: 'Создать союз',
  statusWar: 'Война',
  statusPeace: 'Перемирие',
  statusAlliance: 'Союзник',
  statusDefeated: 'Уничтожен',
  diplomacyLockedNotice:
    'Финальная дуэль (осталось 2): все договоры полностью расторгнуты, новые пакты невозможны до победы одного командира.',
  systemMarketTab: 'Системный рынок',
  sellBtn: 'Продать',
  buyBtn: 'Купить',
  quantityLabel: 'Кол-во',
  pauseTitle: 'Пауза',
  resumeBtn: 'Продолжить',
  restartBtn: 'Новая карта',
  backToTitleBtn: 'Главное меню',
  victoryTitle: 'Победа в Randor!',
  defeatTitle: 'Замок пал',
  playAgainBtn: 'Снова в бой',
  controlsHint: 'Моб: касание / щипок · ПК: WASD или мышь · P: пауза',
  tabBuild: 'Стройка',
  tabArmy: 'Армия',
  tabTactics: 'Штаб',
  tabDiplomacy: 'Мир',
  tabMarket: 'Рынок',
  myCastle: 'Мой замок',
  toolCommand: 'Приказ',
  toolPan: 'Обзор',
  plantedFlag: 'Установленное знамя',
  plantFlagBtn: 'Водрузить знамя (фикс. земли)',
  buildCastleFromFlagBtn: 'Построить замок',
  flagBearerSelectedLabel: 'Знаменосец',
  freeLabel: 'Бесплатно',
  walletBtn: 'Кошелёк',
  vaultBtn: 'Хранилище',
  tournamentsBtn: 'Турниры',
  walletModalTitle: 'Web3-аккаунт и долларовый кошелёк ($)',
  walletOnlyTitle: 'Регистрация и вход только через криптокошелёк',
  walletOnlyDesc:
    'Создание и вход в аккаунт доступны только при подключении кошелька Polygon (Trust Wallet, MetaMask или WalletConnect) с вашим именем командира.',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: 'Кошелёк подключён, имя командира сохранено.',
  walletLinkedMsg: 'Криптокошелёк и имя привязаны к аккаунту.',
  walletNotDetectedMsg:
    'Кошелёк не найден в браузере. Установите расширение или откройте мобильную ссылку.',
  walletConnectProjectHint:
    'Введите WalletConnect Project ID для QR-кода или подключитесь через Trust Wallet / MetaMask.',
  connectWalletFirstErr: 'Сначала подключите Trust Wallet, MetaMask или WalletConnect.',
  mobileDappLabel: 'Моб. DApp',
  internalBalanceLabel: 'Баланс кошелька игры ($ USD)',
  depositTitle: 'Пополнение USD ($) через Polygon (POL)',
  depositMinHint:
    'Пополнение выполняется только токеном POL в сети Polygon Mainnet по текущему курсу POL/USD.',
  minTopUpErr: 'Минимальная сумма пополнения — $1.00.',
  polPriceUnavailableErr: 'Курс POL/USD недоступен. Обновите цену.',
  polTxSentMsg: 'Отправлено {pol} POL в казну! Подтвердите TxHash после 5 блоков Polygon.',
  connectSenderWalletErr: 'Сначала подключите кошелёк отправителя.',
  polDepositVerifiedMsg: 'Депозит {pol} POL подтверждён в сети Polygon, USD зачислены.',
  verifyDepositBtn: 'Проверить TxHash POL',
  sendUsdcDepositBtn: 'Оплатить POL в Polygon',
  withdrawTitle: 'Вывод средств ($5–$2,000 / день)',
  withdrawRangeErr: 'Сумма вывода должна быть от $5 до $2,000.',
  invalidPolygonAddressErr: 'Введите корректный адрес Polygon (0x...).',
  withdrawQueuedReviewMsg: 'Запрос на вывод поставлен на 6-часовую проверку.',
  withdrawQueuedOkMsg: 'Запрос на вывод успешно оформлен.',
  requestWithdrawBtn: 'Запросить вывод',
  ledgerHistoryTitle: 'Журнал транзакций',
  noLedgerRows: 'Транзакций пока нет.',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'Отключить кошелёк',
  vaultTitle: 'Турнирное хранилище',
  p2pMarketTab: 'Рынок игроков (P2P)',
  p2pOnlyNotice:
    'Покупки на рынке игроков списываются напрямую с вашего долларового кошелька ($) и полностью отделены от демо-рынка.',
  p2pWalletBalanceLabel: 'Баланс кошелька ($)',
  p2pTopUpBtn: 'Пополнить',
  sellInMarketBtn: 'Выставить на рынок',
  submitListingBtn: 'Продать за ($)',
  cancelListingBtn: 'Отменить лот',
  buyFromPlayerBtn: 'Купить с кошелька ($)',
  competitiveOnlyBadge: 'Только турниры',
  itemTypeMissile: 'Баллистика',
  itemTypeTank: 'Бронетехника',
  itemTypeTroops: 'Боевой юнит',
  itemTypeToken: 'Игровой токен',
  vaultTokenLabel: 'Токен Randor',
  emptyVaultText: 'Количество этого предмета в хранилище равно 0.',
  emptyMarketText: 'Сейчас на P2P-рынке нет активных предложений от игроков.',
  sellerLabel: 'Продавец',
  vaultAuthToSellErr: 'Сначала подключите кошелёк, чтобы выставить предмет на продажу.',
  vaultMinPriceErr: 'Минимальная цена продажи — $1.00.',
  vaultListedOkMsg: 'Предмет перенесён на P2P-рынок для продажи.',
  vaultCancelledMsg: 'Лот отменён, предмет возвращён в хранилище.',
  marketAuthToBuyErr: 'Подключите кошелёк и пополните баланс USD ($) для покупки.',
  marketInsufficientBalanceErr: 'Недостаточно средств в кошельке ({balance}) для покупки за {price}.',
  marketPurchasedOkMsg: 'Куплено «{title}» с вашего USD-кошелька и добавлено в хранилище.',
  tournamentsSectionTitle: 'Официальные турниры Randor',
  tournamentsMinPlayersRule:
    'Взнос, таймеры регистрации и игры (от 4 часов до нескольких дней) задаются сервером. Победители играют бесплатно повторно; проигравшие оплачивают повторный вход. Оставшиеся войска, танки, ракеты и монеты сохраняются в Хранилище.',
  tournamentPanelLabel: 'Турнир',
  entryFeeLabel: 'Взнос',
  participantsCountLabel: 'Участники',
  prizePoolLabel: 'Призовой фонд',
  registerTournamentBtn: 'Оплатить и войти',
  registeredBadge: 'Вы участвуете',
  emptyTournamentsText: 'Открытых турниров сейчас нет.',
  tournamentMaxLabel: 'макс.',
  tournamentWinnersLabel: 'призёров',
  tournamentInsufficientBalanceErr: 'Недостаточно средств ({balance}) для взноса {fee}.',
  tournamentRegisteredMsg:
    'Вы зарегистрированы в «{title}». При нехватке игроков (< {min}) взнос вернётся автоматически.',
  hourShort: 'ч',
  minShort: 'м',
  vaultCompetitiveNotice:
    'Каждый предмет отображается отдельно, по умолчанию равен 0 и используется только в турнирах (не в демо).',
  authSignInTab: 'Вход',
  authSignUpTab: 'Регистрация',
  authEmailLabel: 'Email',
  authPasswordLabel: 'Пароль',
  authSignInBtn: 'Войти',
  authSignUpBtn: 'Создать',
  authSignOutBtn: 'Выйти',
  hudCommandHeader: 'Командование',
  hudDragToMove: 'Перетащить',
  hudDockToSide: 'Вернуть к краю',
  hudExpand: 'Развернуть',
  hudCollapse: 'Свернуть',
  hudAllLandsBtn: 'Все земли',
  hudAllLandsTitle: 'Показать всю территорию [F]',
  hudToggleLandsViewTitle: 'Переключить обзор всех своих земель',
  hudWorkerShortage: 'Нехватка рабочих',
  hudPopArmyLabel: 'Армия',
  hudPopWorkersLabel: 'Рабочие',
  hudPopEffLabel: 'Эффект.',
  hudTensionSkirmish: 'I · Стычка',
  hudTensionIntense: 'II · Эскалация',
  hudTensionTotalWar: 'III · Тотальная война',
  hudArmedMissilePrompt: '{label} готова ({range} {km})',
  hudPlaceMissilePrompt: '{label} → разместите на своей земле',
  hudBuildPlacePrompt: 'Построить {label} → клик на карту',
  pwaInstallBtn: 'Установить приложение',
  pwaGuideBtn: 'Установить на телефон',
  pwaModalTitle: 'Установка на смартфон (Android / iOS)',
  pwaIosStep1: '1. В Safari нажмите кнопку «Поделиться» (Share).',
  pwaIosStep2: '2. Выберите «На экран „Домой“» для полноэкранного запуска.',
  pwaAndroidStep1: '1. Откройте меню Chrome (три точки) на Android.',
  pwaAndroidStep2: '2. Нажмите «Установить приложение» для офлайн-демо игры.',
  pwaAckBtn: 'Понятно',
  offlineBanner: 'Офлайн-режим — активен демо-режим',
  systemMarketShopTab: 'Системный магазин',
  systemMarketOnlyNotice:
    'Покупайте ракеты, войска, танки и монеты с USD-кошелька по ценам сервера. Покупки сразу поступают в Хранилище.',
  buyToVaultBtn: 'Купить в хранилище',
  systemPurchasedOkMsg: '«{title}» куплено и перенесено в ваше Хранилище.',
  deployInMatchBtn: 'Применить в бою',
  enterTournamentMatchBtn: 'Войти в турнирный бой',
  resumeTournamentMatchBtn: 'Продолжить сохранённый бой',
  replayFreeWinnerBtn: 'Играть снова (бесплатно для победителя)',
  replayPaidLoserBtn: 'Играть снова (повторный вход)',
  registrationWindowLabel: 'Регистрация',
  playWindowLabel: 'Окно боя',
  savedMatchBadge: 'Сохранён',
  vaultSavedSummaryText: 'Все уцелевшие войска, танки, ракеты и монеты сохранены в Хранилище!',
  polPriceDbLabel: 'Курс POL (БД)',
  vaultAndMarketsHudBtn: 'Хранилище / Рынок',
  tournamentTimeLeftLabel: 'Турнир',
  matchAutosavedNotice: 'Прогресс турнирного боя сохраняется автоматически при выходе.',
  reentryFeeLabel: 'Повторный вход',
  winnerFreeReplayBadge: 'Победитель · бесплатный повтор',
  loserPaidReplayBadge: 'Проигравший · платный повтор',
  tournamentWaitPlayWindowMsg: 'Бой начнётся после конца регистрации',
  vaultDeployedMsg: '«{title}» отправлено из Хранилища в бой!',
  emptySystemMarketText: 'В базе данных пока не заданы товары и цены системного рынка.',
  goToSystemMarketBtn: 'Купить на системном рынке',
  donateBtn: 'Донат (10+ POL)',
  donateModalTitle: 'Поддержка Randor · Донат POL',
  donateSubtitle: 'Подключите кошелёк Polygon и отправьте от 10 POL на адрес получателя из базы данных.',
  donateAmountPolLabel: 'Сумма (мин. 10 POL)',
  donateNoteLabel: 'Комментарий (необязательно)',
  donateSendBtn: 'Отправить донат в Polygon',
  donateVerifyHashBtn: 'Проверить TxHash доната',
  donateMinError: 'Минимальный донат — 10 POL.',
  donateSuccessMsg: 'Спасибо! Донат {pol} POL подтверждён и сохранён в БД.',
  recentDonationsTitle: 'Последние донаты',
  treasuryNotConfiguredMsg: 'Адрес кошелька Polygon ещё не настроен в базе данных.',
  burnForDemoBtn: 'Сжечь в Демо-хранилище',
  burnSuccessMsg: 'Предмет сожжён и перенесён в Демо-хранилище!',
  demoVaultTab: 'Демо-хранилище',
  demoVaultEmptyText: 'Демо-хранилище пусто. Сожгите предмет из Хранилища для использования в Демо-режиме.',
  deployInDemoBtn: 'Применить в Демо',
  saveDemoGameBtn: 'Сохранить игру',
  demoSavedBadge: 'Сохранено!',
  resumeSavedDemoBtn: 'Продолжить Демо-бой',
  savedDemoInfoText: 'Сохранённый бой · {enemies} врагов · {time}',
  discardSavedDemoBtn: 'Удалить сохранение',
  withdrawalHistoryTitle: 'История заявок на вывод',
  withdrawalEmptyHistory: 'Заявок на вывод пока нет.',
  systemDbPricePending: 'Цена в БД не задана',
};

const UK: TranslationBundle = {
  brandTitle: 'Randor · Стратегія 2D',
  brandSubtitle: 'RANDOR · 2D RTS',
  breathingTag: 'Економіка та стратегія',
  hardTag: 'Фікс. складність: Складна · Кожен за себе',
  platformTag: 'Телефон і ПК',
  languageSelectorLabel: 'Мова:',
  chooseFlag: 'Прапор командира:',
  dynamicWorldHint: 'Мапа, стратегії ворогів і економіка змінюються щоразу',
  difficultyTitle: 'Складність:',
  diffNormal: 'Звичайна',
  diffHard: 'Складна',
  diffBrutal: 'Брутальна',
  demoHeading: 'Налаштування одиночного бою',
  demoBadge: 'Танк $110,000',
  demoDesc:
    'Танк $110,000, бійці $2,500–$14,000. Будуйте 3D-стіни, окопи, запускайте ракети та вільно торгуйте ресурсами.',
  demoUsernameLabel: 'Ім’я командира',
  usernameGateDesc:
    'Це ім’я зберігається назавжди, показується в Гаманці та прив’язується до вашого криптогаманця на сервері.',
  usernameGateSubmit: 'Зберегти ім’я та увійти',
  usernameInvalidMin: 'Введіть коректне ім’я (мінімум 2 символи).',
  usernameInvalidGeneric: 'Некоректне ім’я.',
  demoEnemyLabel: 'Замки ворогів (1–5 · макс. 6)',
  enemyCountRangeError: 'Кількість ворогів має бути від 1 до {max}.',
  startDemoBtn: 'Почати бій',
  water: 'Вода',
  wheat: 'Зерно',
  wood: 'Дерево',
  stone: 'Камінь',
  army: 'Армія',
  enemiesLabel: 'Вороги',
  gameDollarsLabel: 'Ігр. $',
  timeLabel: 'Час',
  house: 'Дім',
  apartment: 'Вежа',
  barracks: 'Казарма',
  farm: 'Ферма',
  quarry: 'Кар’єр',
  wall: 'Стіна 3D',
  trench: 'Окоп',
  demolishBtn: 'Знести',
  missile1: 'Ракета 1',
  missile2: 'Балістична ракета 2',
  missile3: 'МБР 3',
  missilesLabel: 'Ракети',
  populationLabel: 'Насел.',
  transferToAllyBtn: 'Надіслати союзнику',
  kmLabel: 'км',
  rifleSquare: 'Стрілець',
  rifleDiamond: 'Рейнджер',
  rifleScout: 'Розвідник',
  rifleElite: 'Гвардія',
  bomber: 'Бомбардир',
  flagBearer: 'Прапороносець',
  tank: 'Танк',
  territoryAreaLabel: 'Земля',
  selectAllArmy: 'Вся армія [Ctrl+A]',
  cancelBuild: 'Скасувати',
  diplomacyBtn: 'Мир / Союз',
  marketBtn: 'Ринок',
  diplomacyTitle: 'Дипломатія, мир до 10 хв і союз',
  marketTitle: 'Ринок ресурсів',
  timedPeace: 'Тимчасовий мир (1–10 хв)',
  permanentAlliance: 'Постійний союз',
  breakPact: 'Розірвати договір',
  peaceMinutes: 'Хвилин',
  signPeaceBtn: 'Підписати мир',
  signAllianceBtn: 'Укласти союз',
  statusWar: 'Війна',
  statusPeace: 'Мир',
  statusAlliance: 'Союзник',
  statusDefeated: 'Зник',
  diplomacyLockedNotice:
    'Фінальна дуель (залишилось 2): усі договори повністю розірвано, нові пакти неможливі до перемоги одного командира.',
  systemMarketTab: 'Системний ринок',
  sellBtn: 'Продати',
  buyBtn: 'Купити',
  quantityLabel: 'К-сть',
  pauseTitle: 'Пауза',
  resumeBtn: 'Продовжити',
  restartBtn: 'Нова мапа',
  backToTitleBtn: 'Головне меню',
  victoryTitle: 'Повна перемога Randor!',
  defeatTitle: 'Замок впав',
  playAgainBtn: 'Грати знову',
  controlsHint: 'Моб: дотик / масштаб · ПК: WASD або миша · P: пауза',
  tabBuild: 'Будівля',
  tabArmy: 'Армія',
  tabTactics: 'Штаб',
  tabDiplomacy: 'Мир',
  tabMarket: 'Ринок',
  myCastle: 'Мій замок',
  toolCommand: 'Наказ',
  toolPan: 'Мапа',
  plantedFlag: 'Встановлений прапор',
  plantFlagBtn: 'Встановити прапор (фікс. землі)',
  buildCastleFromFlagBtn: 'Побудувати замок',
  flagBearerSelectedLabel: 'Прапороносець',
  freeLabel: 'Безкоштовно',
  walletBtn: 'Гаманець',
  vaultBtn: 'Сховище',
  tournamentsBtn: 'Турніри',
  walletModalTitle: 'Web3-акаунт та доларовий гаманець ($)',
  walletOnlyTitle: 'Реєстрація та вхід лише через криптогаманець',
  walletOnlyDesc:
    'Створення облікового запису і вхід виконуються виключно через підключення гаманця Polygon (Trust Wallet, MetaMask або WalletConnect).',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: 'Гаманець підключено, ім’я збережено.',
  walletLinkedMsg: 'Криптогаманець та ім’я прив’язано до акаунта.',
  walletNotDetectedMsg:
    'Гаманець не виявлено у браузері. Встановіть розширення або відкрийте мобільний застосунок.',
  walletConnectProjectHint:
    'Введіть WalletConnect Project ID для QR або підключіть Trust Wallet / MetaMask.',
  connectWalletFirstErr: 'Спочатку підключіть Trust Wallet, MetaMask або WalletConnect.',
  mobileDappLabel: 'Моб. DApp',
  internalBalanceLabel: 'Баланс гаманця гри ($ USD)',
  depositTitle: 'Купівля USD ($) за Polygon (POL)',
  depositMinHint:
    'Поповнення приймається лише в POL у мережі Polygon Mainnet за актуальним курсом.',
  minTopUpErr: 'Мінімальна сума поповнення — $1.00.',
  polPriceUnavailableErr: 'Курс POL/USD недоступний. Оновіть ціну.',
  polTxSentMsg: 'Надіслано {pol} POL! Підтвердіть TxHash після 5 підтверджень у Polygon.',
  connectSenderWalletErr: 'Спочатку підключіть гаманець відправника.',
  polDepositVerifiedMsg: 'Депозит {pol} POL підтверджено, USD зараховано.',
  verifyDepositBtn: 'Перевірити TxHash POL',
  sendUsdcDepositBtn: 'Оплатити POL у Polygon',
  withdrawTitle: 'Виведення ($5–$2,000 / день)',
  withdrawRangeErr: 'Сума виведення має бути від $5 до $2,000.',
  invalidPolygonAddressErr: 'Введіть коректну адресу Polygon (0x...).',
  withdrawQueuedReviewMsg: 'Запит на виведення поставлено на 6-годинну перевірку.',
  withdrawQueuedOkMsg: 'Запит на виведення успішно створено.',
  requestWithdrawBtn: 'Запросити виведення',
  ledgerHistoryTitle: 'Журнал транзакцій',
  noLedgerRows: 'Транзакцій ще немає.',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'Відключити гаманець',
  vaultTitle: 'Турнірне сховище',
  p2pMarketTab: 'Ринок гравців (P2P)',
  p2pOnlyNotice:
    'Покупки на ринку списуються безпосередньо з вашого гаманця ($) і не пов’язані з демо-ринком.',
  p2pWalletBalanceLabel: 'Баланс гаманця ($)',
  p2pTopUpBtn: 'Поповнити',
  sellInMarketBtn: 'Передати на ринок',
  submitListingBtn: 'Виставити за ($)',
  cancelListingBtn: 'Скасувати лот',
  buyFromPlayerBtn: 'Купити з гаманця ($)',
  competitiveOnlyBadge: 'Лише турніри',
  itemTypeMissile: 'Балістика',
  itemTypeTank: 'Бронетехніка',
  itemTypeTroops: 'Бойовий юніт',
  itemTypeToken: 'Токен гри',
  vaultTokenLabel: 'Токен Randor',
  emptyVaultText: 'Кількість цього предмета у сховищі дорівнює 0.',
  emptyMarketText: 'На P2P-ринку зараз немає пропозицій від гравців.',
  sellerLabel: 'Продавець',
  vaultAuthToSellErr: 'Спочатку підключіть гаманець для виставлення предмета.',
  vaultMinPriceErr: 'Мінімальна ціна — $1.00.',
  vaultListedOkMsg: 'Предмет передано на P2P-ринок для продажу.',
  vaultCancelledMsg: 'Лот скасовано, предмет повернено до сховища.',
  marketAuthToBuyErr: 'Підключіть гаманець і поповніть баланс USD ($) для купівлі.',
  marketInsufficientBalanceErr: 'Недостатньо коштів у гаманці ({balance}) для купівлі за {price}.',
  marketPurchasedOkMsg: 'Придбано «{title}» з вашого USD-гаманця та додано у сховище.',
  tournamentsSectionTitle: 'Офіційні турніри Randor',
  tournamentsMinPlayersRule:
    'Внесок і таймери реєстрації та гри (від 4 годин до кількох днів) задаються сервером. Переможці грають повторно безкоштовно; переможені сплачують повторний вхід. Вцілілі війська, танки, ракети та монети зберігаються у Сховищі.',
  tournamentPanelLabel: 'Турнір',
  entryFeeLabel: 'Внесок',
  participantsCountLabel: 'Учасники',
  prizePoolLabel: 'Призовий фонд',
  registerTournamentBtn: 'Сплатити та увійти',
  registeredBadge: 'Зареєстровано',
  emptyTournamentsText: 'Наразі відкритих турнірів немає.',
  tournamentMaxLabel: 'макс.',
  tournamentWinnersLabel: 'переможців',
  tournamentInsufficientBalanceErr: 'Недостатньо коштів ({balance}) для внеску {fee}.',
  tournamentRegisteredMsg:
    'Ви зареєстровані в «{title}». Якщо учасників < {min}, внесок повернеться автоматично.',
  hourShort: 'г',
  minShort: 'хв',
  vaultCompetitiveNotice:
    'Кожен предмет відображається окремо, типово має кількість 0 і діє лише в турнірах (не в демо).',
  authSignInTab: 'Вхід',
  authSignUpTab: 'Реєстрація',
  authEmailLabel: 'Email',
  authPasswordLabel: 'Пароль',
  authSignInBtn: 'Увійти',
  authSignUpBtn: 'Створити',
  authSignOutBtn: 'Вийти',
  hudCommandHeader: 'Командування',
  hudDragToMove: 'Перетягти',
  hudDockToSide: 'До краю',
  hudExpand: 'Розгорнути',
  hudCollapse: 'Згорнути',
  hudAllLandsBtn: 'Усі землі',
  hudAllLandsTitle: 'Показати всю територію [F]',
  hudToggleLandsViewTitle: 'Перемкнути огляд усіх своїх земель',
  hudWorkerShortage: 'Брак робітників',
  hudPopArmyLabel: 'Армія',
  hudPopWorkersLabel: 'Робітники',
  hudPopEffLabel: 'Ефект.',
  hudTensionSkirmish: 'I · Сутичка',
  hudTensionIntense: 'II · Загострення',
  hudTensionTotalWar: 'III · Тотальна війна',
  hudArmedMissilePrompt: '{label} готова ({range} {km})',
  hudPlaceMissilePrompt: '{label} → розмістіть на своїй території',
  hudBuildPlacePrompt: 'Побудувати {label} → клік на мапі',
  pwaInstallBtn: 'Встановити додаток',
  pwaGuideBtn: 'Встановити на телефон',
  pwaModalTitle: 'Встановлення на смартфон (Android / iOS)',
  pwaIosStep1: '1. У Safari натисніть кнопку «Поділитися» (Share).',
  pwaIosStep2: '2. Оберіть «На початковий екран» для повноекранної гри.',
  pwaAndroidStep1: '1. Відкрийте меню Chrome (три крапки) на Android.',
  pwaAndroidStep2: '2. Натисніть «Установити додаток» для підтримки офлайн-демо.',
  pwaAckBtn: 'Зрозуміло',
  offlineBanner: 'Офлайн-режим — активний демо-режим',
  systemMarketShopTab: 'Системний ринок',
  systemMarketOnlyNotice:
    'Купуйте ракети, війська, танки та монети з USD-гаманця за цінами сервера — одразу у Сховище.',
  buyToVaultBtn: 'Купити у сховище',
  systemPurchasedOkMsg: '«{title}» придбано та перенесено до вашого Сховища.',
  deployInMatchBtn: 'Використати в бою',
  enterTournamentMatchBtn: 'Увійти в турнірний бій',
  resumeTournamentMatchBtn: 'Продовжити збережений бій',
  replayFreeWinnerBtn: 'Грати знову (безкоштовно)',
  replayPaidLoserBtn: 'Грати знову (повторний вхід)',
  registrationWindowLabel: 'Реєстрація',
  playWindowLabel: 'Час гри',
  savedMatchBadge: 'Збережено',
  vaultSavedSummaryText: 'Усі вцілілі війська, танки, ракети та монети збережено у Сховищі!',
  polPriceDbLabel: 'Курс POL (БД)',
  vaultAndMarketsHudBtn: 'Сховище / Ринок',
  tournamentTimeLeftLabel: 'Турнір',
  matchAutosavedNotice: 'Прогрес турнірного бою зберігається автоматично.',
  reentryFeeLabel: 'Повторний вхід',
  winnerFreeReplayBadge: 'Переможець · безкоштовно',
  loserPaidReplayBadge: 'Поразка · платний вхід',
  tournamentWaitPlayWindowMsg: 'Бій відкриється після реєстрації',
  vaultDeployedMsg: '«{title}» застосовано зі Сховища в бій!',
  emptySystemMarketText: 'У базі даних ще не задано товари та ціни системного ринку.',
  goToSystemMarketBtn: 'Купити на системному ринку',
  donateBtn: 'Донат (10+ POL)',
  donateModalTitle: 'Підтримка Randor · Донат POL',
  donateSubtitle: 'Підключіть гаманець Polygon і надішліть від 10 POL на адресу з бази даних.',
  donateAmountPolLabel: 'Сума (мін. 10 POL)',
  donateNoteLabel: 'Примітка (необов’язково)',
  donateSendBtn: 'Надіслати донат у Polygon',
  donateVerifyHashBtn: 'Перевірити TxHash донату',
  donateMinError: 'Мінімальний донат — 10 POL.',
  donateSuccessMsg: 'Дякуємо! Донат {pol} POL підтверджено та збережено.',
  recentDonationsTitle: 'Останні донати',
  treasuryNotConfiguredMsg: 'Адресу гаманця Polygon ще не налаштовано в базі даних.',
  burnForDemoBtn: 'Спалити для Демо',
  burnSuccessMsg: 'Предмет спалено та перенесено до Демо-сховища!',
  demoVaultTab: 'Демо-сховище',
  demoVaultEmptyText: 'Демо-сховище порожнє. Спаліть предмет зі Сховища для гри в Демо.',
  deployInDemoBtn: 'Використати в Демо',
  saveDemoGameBtn: 'Зберегти гру',
  demoSavedBadge: 'Збережено!',
  resumeSavedDemoBtn: 'Продовжити Демо-бій',
  savedDemoInfoText: 'Збережений бій · {enemies} ворогів · {time}',
  discardSavedDemoBtn: 'Видалити збереження',
  withdrawalHistoryTitle: 'Історія заявок на виведення',
  withdrawalEmptyHistory: 'Заявок на виведення ще немає.',
  systemDbPricePending: 'Очікує ціни в БД',
};

const ZH: TranslationBundle = {
  brandTitle: 'Randor · 即时战略 2D',
  brandSubtitle: 'RANDOR · 2D RTS',
  breathingTag: '即时经济战略',
  hardTag: '固定困难 · 全员混战',
  platformTag: '手机与网页',
  languageSelectorLabel: '语言：',
  chooseFlag: '选择指挥官战旗：',
  dynamicWorldHint: '每局地图、敌军策略与经济动态变化',
  difficultyTitle: '难度等级：',
  diffNormal: '标准',
  diffHard: '困难',
  diffBrutal: '残酷',
  demoHeading: '单人战役设置',
  demoBadge: '硬核经济 ($110,000 坦克)',
  demoDesc: '坦克 $110,000，士兵 $2,500–$14,000。建造3D城墙与战壕、发射战略导弹并自由贸易资源。',
  demoUsernameLabel: '指挥官名称',
  usernameGateDesc: '该名称将永久保存，显示在您的钱包中，并在连接加密钱包时同步保存到您的账号。',
  usernameGateSubmit: '保存名称并进入菜单',
  usernameInvalidMin: '请输入有效名称（至少 2 个字符）。',
  usernameInvalidGeneric: '用户名无效。',
  demoEnemyLabel: '敌方城堡数量 (1–5 · 最多6人)',
  enemyCountRangeError: '敌方数量必须在 1 到 {max} 之间。',
  startDemoBtn: '开始战斗',
  water: '水',
  wheat: '小麦',
  wood: '木材',
  stone: '石料',
  army: '部队',
  enemiesLabel: '敌军',
  gameDollarsLabel: '游戏$',
  timeLabel: '时间',
  house: '民居',
  apartment: '高塔',
  barracks: '兵营',
  farm: '农场',
  quarry: '采石场',
  wall: '3D 城墙',
  trench: '沙袋战壕',
  demolishBtn: '拆除',
  missile1: '战术导弹 1',
  missile2: '弹道导弹 2',
  missile3: '战略洲际导弹 3',
  missilesLabel: '导弹',
  populationLabel: '人口',
  transferToAllyBtn: '支援盟友基地',
  kmLabel: '公里',
  rifleSquare: '步兵',
  rifleDiamond: '游侠',
  rifleScout: '斥候',
  rifleElite: '精锐',
  bomber: '炮兵',
  flagBearer: '旗手',
  tank: '坦克',
  territoryAreaLabel: '领土',
  selectAllArmy: '全军 [Ctrl+A]',
  cancelBuild: '取消建造',
  diplomacyBtn: '外交条约',
  marketBtn: '资源市场',
  diplomacyTitle: '外交：限时停战(最长10分钟)与永久同盟',
  marketTitle: '资源市场',
  timedPeace: '限时和平 (1–10分钟)',
  permanentAlliance: '永久同盟条约',
  breakPact: '废除条约',
  peaceMinutes: '和平时长(分)',
  signPeaceBtn: '签订停战',
  signAllianceBtn: '缔结永久同盟',
  statusWar: '交战中',
  statusPeace: '停战中',
  statusAlliance: '永久盟友',
  statusDefeated: '已毁灭',
  diplomacyLockedNotice:
    '最终对决（仅剩2名指挥官）：所有条约已彻底废除，无法签订新条约，直至仅剩最后1位胜利者。',
  systemMarketTab: '系统交易所',
  sellBtn: '卖给系统',
  buyBtn: '向系统购买',
  quantityLabel: '数量',
  pauseTitle: '游戏暂停',
  resumeBtn: '继续',
  restartBtn: '生成新地图',
  backToTitleBtn: '返回主菜单',
  victoryTitle: 'Randor 全面胜利！',
  defeatTitle: '主堡沦陷',
  playAgainBtn: '再来一局',
  controlsHint: '手机：拖拽/双指缩放 · 电脑：WASD 或鼠标 · P：暂停',
  tabBuild: '建造',
  tabArmy: '兵营',
  tabTactics: '指挥',
  tabDiplomacy: '外交',
  tabMarket: '市场',
  myCastle: '主堡',
  toolCommand: '指令',
  toolPan: '移动',
  plantedFlag: '固定战旗',
  plantFlagBtn: '插旗固定领土',
  buildCastleFromFlagBtn: '建造城堡',
  flagBearerSelectedLabel: '旗手',
  freeLabel: '免费',
  walletBtn: '钱包',
  vaultBtn: '仓库',
  tournamentsBtn: '锦标赛',
  walletModalTitle: 'Web3 钱包账号与美元余额 ($)',
  walletOnlyTitle: '仅支持通过加密货币钱包注册与登录',
  walletOnlyDesc:
    '竞技账号仅通过连接 Polygon 钱包（Trust Wallet、MetaMask 或 WalletConnect）并绑定指挥官名称创建。',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: '钱包已连接，指挥官名称已同步保存。',
  walletLinkedMsg: '加密钱包与名称已安全绑定至您的账号。',
  walletNotDetectedMsg: '未在浏览器中检测到该钱包。请安装插件或在手机上打开 DApp 链接。',
  walletConnectProjectHint: '请输入 WalletConnect Project ID 扫码，或使用 Trust Wallet / MetaMask。',
  connectWalletFirstErr: '请先连接 Trust Wallet、MetaMask 或 WalletConnect。',
  mobileDappLabel: '手机端 DApp',
  internalBalanceLabel: '游戏钱包余额 (美元 $)',
  depositTitle: '使用 Polygon (POL) 充值美元 ($)',
  depositMinHint: '美元充值仅支持 Polygon 主网原生 POL，按实时 POL/USD 汇率结算。',
  minTopUpErr: '最低充值金额为 $1.00。',
  polPriceUnavailableErr: '实时 POL 价格暂不可用，请刷新汇率。',
  polTxSentMsg: '已向金库发送 {pol} POL！请等待 5 个区块确认后点击验证。',
  connectSenderWalletErr: '请先连接付款钱包。',
  polDepositVerifiedMsg: 'Polygon 链上 {pol} POL 已确认，美元余额已到账。',
  verifyDepositBtn: '验证 POL 交易哈希',
  sendUsdcDepositBtn: '使用 Polygon POL 支付',
  withdrawTitle: '提现 ($5–$2,000 / 天)',
  withdrawRangeErr: '提现金额必须在 $5 至 $2,000 之间。',
  invalidPolygonAddressErr: '请输入有效的 0x Polygon 目标地址。',
  withdrawQueuedReviewMsg: '提现申请已进入 6 小时安全审核队列。',
  withdrawQueuedOkMsg: '提现申请已提交成功。',
  requestWithdrawBtn: '申请提现',
  ledgerHistoryTitle: '资金账本记录',
  noLedgerRows: '暂无交易记录。',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: '断开钱包',
  vaultTitle: '竞技物品仓库',
  p2pMarketTab: '玩家交易市场 (P2P)',
  p2pOnlyNotice: '市场购买直接从您的游戏内美元 ($) 钱包扣款，与单人试玩系统市场完全隔离。',
  p2pWalletBalanceLabel: '美元钱包余额',
  p2pTopUpBtn: '充值钱包',
  sellInMarketBtn: '转入市场上架',
  submitListingBtn: '发布出售 ($)',
  cancelListingBtn: '取消上架',
  buyFromPlayerBtn: '用美元钱包购买',
  competitiveOnlyBadge: '仅限赛事模式',
  itemTypeMissile: '弹道导弹',
  itemTypeTank: '重型坦克',
  itemTypeTroops: '作战兵种',
  itemTypeToken: '游戏代币',
  vaultTokenLabel: 'Randor 代币',
  emptyVaultText: '仓库中该物品当前数量为 0。',
  emptyMarketText: '当前玩家市场上暂无在售物品。',
  sellerLabel: '卖家',
  vaultAuthToSellErr: '请先连接钱包，再将物品转移至市场上架。',
  vaultMinPriceErr: '出售价格不能低于 $1.00。',
  vaultListedOkMsg: '物品已从仓库转入 P2P 市场上架出售。',
  vaultCancelledMsg: '已取消出售，物品已退回仓库。',
  marketAuthToBuyErr: '请先连接钱包并充值美元余额，然后再进行应用内购买。',
  marketInsufficientBalanceErr: '美元钱包余额不足 ({balance})，无法购买 ({price})。',
  marketPurchasedOkMsg: '已使用美元钱包购买「{title}」并放入您的仓库。',
  tournamentsSectionTitle: 'Randor 官方锦标赛',
  tournamentsMinPlayersRule: '所有赛事均设有报名时段与比赛时段（4小时至多天）。胜者免费重赛，败者需支付服务器设定的重入费；剩余士兵、坦克、导弹与金币均存入仓库。',
  tournamentPanelLabel: '赛事',
  entryFeeLabel: '报名费',
  participantsCountLabel: '参赛人数',
  prizePoolLabel: '奖池总额',
  registerTournamentBtn: '支付报名并参赛',
  registeredBadge: '已报名',
  emptyTournamentsText: '当前暂无开放报名的赛事。',
  tournamentMaxLabel: '上限',
  tournamentWinnersLabel: '名获奖',
  tournamentInsufficientBalanceErr: '钱包余额 ({balance}) 不足以支付报名费 {fee}。',
  tournamentRegisteredMsg: '已成功报名「{title}」。若截止时不足 {min} 人将自动全额退款。',
  hourShort: '时',
  minShort: '分',
  vaultCompetitiveNotice: '所有导弹与兵种在仓库中均独立显示，默认数量为 0，且仅限竞技赛事模式使用（不可用于试玩）。',
  authSignInTab: '登录',
  authSignUpTab: '注册',
  authEmailLabel: '邮箱',
  authPasswordLabel: '密码',
  authSignInBtn: '登录',
  authSignUpBtn: '创建',
  authSignOutBtn: '退出登录',
  hudCommandHeader: '指挥面板',
  hudDragToMove: '拖动移动',
  hudDockToSide: '归位到侧边',
  hudExpand: '展开',
  hudCollapse: '收起',
  hudAllLandsBtn: '己方全境',
  hudAllLandsTitle: '查看己方全部领土 [F]',
  hudToggleLandsViewTitle: '切换己方全境建造视角',
  hudWorkerShortage: '工人不足',
  hudPopArmyLabel: '军队',
  hudPopWorkersLabel: '工人',
  hudPopEffLabel: '效率',
  hudTensionSkirmish: 'I · 边境冲突',
  hudTensionIntense: 'II · 激烈交锋',
  hudTensionTotalWar: 'III · 全面战争',
  hudArmedMissilePrompt: '{label} 已就绪 ({range} {km})',
  hudPlaceMissilePrompt: '{label} → 请在领土内部署',
  hudBuildPlacePrompt: '建造 {label} → 点击地图放置',
  pwaInstallBtn: '安装安卓 / 网页应用',
  pwaGuideBtn: '安装到手机',
  pwaModalTitle: '安装手机端应用 (Android / iOS)',
  pwaIosStep1: '1. 在 Safari 浏览器中点击「分享」按钮。',
  pwaIosStep2: '2. 选择「添加到主屏幕」即可全屏运行。',
  pwaAndroidStep1: '1. 在安卓 Chrome 中打开右上角菜单。',
  pwaAndroidStep2: '2. 点击「安装应用」即可离线畅玩试玩模式。',
  pwaAckBtn: '知道了',
  offlineBanner: '离线模式 — 单人试玩可用',
  systemMarketShopTab: '系统商店',
  systemMarketOnlyNotice: '使用美元钱包按数据库价格购买导弹、兵种、坦克和金币包，购买后直接存入您的仓库。',
  buyToVaultBtn: '购买并存入仓库',
  systemPurchasedOkMsg: '已从系统商店购买「{title}」并存入仓库。',
  deployInMatchBtn: '在战局中使用',
  enterTournamentMatchBtn: '进入锦标赛战局',
  resumeTournamentMatchBtn: '继续已保存战局',
  replayFreeWinnerBtn: '再次出战（胜者免费）',
  replayPaidLoserBtn: '支付重入费再战',
  registrationWindowLabel: '报名时间',
  playWindowLabel: '比赛时间',
  savedMatchBadge: '已保存战局',
  vaultSavedSummaryText: '所有幸存兵力、坦克、导弹与剩余金币已自动存入您的仓库！',
  polPriceDbLabel: 'POL/USD 数据库汇率',
  vaultAndMarketsHudBtn: '仓库 / 市场',
  tournamentTimeLeftLabel: '赛事时间',
  matchAutosavedNotice: '锦标赛进度会自动保存，断开或返回后可继续当前战局。',
  reentryFeeLabel: '重入费',
  winnerFreeReplayBadge: '胜者 · 免费重赛',
  loserPaidReplayBadge: '败者 · 需付重入费',
  tournamentWaitPlayWindowMsg: '报名结束后开启比赛',
  vaultDeployedMsg: '已从仓库部署「{title}」至战场！',
  emptySystemMarketText: '数据库中尚未配置系统市场商品与价格。',
  goToSystemMarketBtn: '前往系统市场购买',
  donateBtn: '捐赠 (10+ POL)',
  donateModalTitle: '支持 Randor · Polygon 捐赠',
  donateSubtitle: '连接 Polygon 钱包，向数据库配置的接收钱包捐赠 10 POL 或以上。',
  donateAmountPolLabel: '捐赠金额 (最低 10 POL)',
  donateNoteLabel: '备注 (可选)',
  donateSendBtn: '使用钱包发送捐赠',
  donateVerifyHashBtn: '验证捐赠交易哈希',
  donateMinError: '最低捐赠金额为 10 POL。',
  donateSuccessMsg: '感谢支持！已验证并记录 {pol} POL 捐赠。',
  recentDonationsTitle: '最近已验证捐赠',
  treasuryNotConfiguredMsg: '数据库尚未配置 Polygon 收款钱包地址。',
  burnForDemoBtn: '销毁并转入试玩仓',
  burnSuccessMsg: '物品已销毁并转入试玩仓库！',
  demoVaultTab: '试玩仓库',
  demoVaultEmptyText: '试玩仓库暂无物品。请先在主仓库销毁物品，即可在试玩战斗中部署使用。',
  deployInDemoBtn: '在试玩中部署',
  saveDemoGameBtn: '保存战局',
  demoSavedBadge: '已保存！',
  resumeSavedDemoBtn: '继续已保存的试玩战斗',
  savedDemoInfoText: '已保存战局 · {enemies} 个敌人 · {time}',
  discardSavedDemoBtn: '删除存档',
  withdrawalHistoryTitle: '提现申请记录',
  withdrawalEmptyHistory: '暂无提现申请记录。',
  systemDbPricePending: '等待数据库定价',
};

const JA: TranslationBundle = {
  brandTitle: 'Randor · 2D戦略RTS',
  brandSubtitle: 'RANDOR · 2D RTS',
  breathingTag: '即時経済・戦略',
  hardTag: '固定ハード · 全員乱戦',
  platformTag: 'モバイル & Web',
  languageSelectorLabel: '言語:',
  chooseFlag: '司令官フラッグ選択：',
  dynamicWorldHint: '地形・敵戦略・経済が毎回変化します',
  difficultyTitle: '難易度：',
  diffNormal: '標準',
  diffHard: 'ハード',
  diffBrutal: 'ブルータル',
  demoHeading: 'シングルプレイヤー戦設定',
  demoBadge: '戦車 $110,000',
  demoDesc: '戦車 $110,000、歩兵 $2,500–$14,000。3D防壁や塹壕の建設、戦略ミサイル発射、自由な資源取引が可能です。',
  demoUsernameLabel: '司令官名',
  usernameGateDesc: 'この司令官名は永続保存され、ウォレットに表示され、暗号資産ウォレット接続時にアカウントへ登録されます。',
  usernameGateSubmit: '名前を保存してメニューへ',
  usernameInvalidMin: '2文字以上の有効な司令官名を入力してください。',
  usernameInvalidGeneric: '無効な名前です。',
  demoEnemyLabel: '敵城の数 (1–5 · 最大6人)',
  enemyCountRangeError: '敵の数は 1〜{max} の間で指定してください。',
  startDemoBtn: '出撃する',
  water: '水',
  wheat: '小麦',
  wood: '木材',
  stone: '石材',
  army: '軍隊',
  enemiesLabel: '敵城',
  gameDollarsLabel: 'ゲーム$',
  timeLabel: '経過時間',
  house: '住宅',
  apartment: '高層塔',
  barracks: '兵舎',
  farm: '農場',
  quarry: '採掘所',
  wall: '3D防壁',
  trench: '土嚢塹壕',
  demolishBtn: '解体',
  missile1: '戦術ミサイル1',
  missile2: '弾道ミサイル2',
  missile3: '大陸間弾道ミサイル3',
  missilesLabel: 'ミサイル',
  populationLabel: '人口',
  transferToAllyBtn: '同盟基地へ派遣',
  kmLabel: 'km',
  rifleSquare: '小銃兵',
  rifleDiamond: '精鋭狙撃',
  rifleScout: '偵察兵',
  rifleElite: '親衛隊',
  bomber: '砲撃兵',
  flagBearer: '旗手',
  tank: '重戦車',
  territoryAreaLabel: '領土',
  selectAllArmy: '全軍選択 [Ctrl+A]',
  cancelBuild: '建設中止',
  diplomacyBtn: '和平・同盟',
  marketBtn: '資源市場',
  diplomacyTitle: '外交（最大10分停戦・恒久同盟）',
  marketTitle: '資源市場',
  timedPeace: '期限付き停戦 (1–10分)',
  permanentAlliance: '恒久同盟契約',
  breakPact: '条約破棄',
  peaceMinutes: '停戦時間(分)',
  signPeaceBtn: '停戦を結ぶ',
  signAllianceBtn: '恒久同盟を結ぶ',
  statusWar: '交戦中',
  statusPeace: '停戦中',
  statusAlliance: '同盟国',
  statusDefeated: '消滅',
  diplomacyLockedNotice:
    '最終決戦（残り2名）：すべての条約は完全に破棄され、最後の1名になるまで新規契約は結べません。',
  systemMarketTab: 'システム取引',
  sellBtn: '売却',
  buyBtn: '購入',
  quantityLabel: '数量',
  pauseTitle: '一時停止',
  resumeBtn: '再開',
  restartBtn: '新しいマップ',
  backToTitleBtn: 'メインメニュー',
  victoryTitle: 'Randor 完全勝利！',
  defeatTitle: '城が陥落しました',
  playAgainBtn: 'もう一度',
  controlsHint: 'スマホ: スワイプ/ピンチ · PC: WASD/マウス · P: 停止',
  tabBuild: '建設',
  tabArmy: '兵舎',
  tabTactics: '指揮',
  tabDiplomacy: '外交',
  tabMarket: '市場',
  myCastle: '自城',
  toolCommand: '指令',
  toolPan: '視点',
  plantedFlag: '固定軍旗',
  plantFlagBtn: '軍旗を立てる（領土固定）',
  buildCastleFromFlagBtn: '城を建設',
  flagBearerSelectedLabel: '旗手',
  freeLabel: '無料',
  walletBtn: 'ウォレット',
  vaultBtn: '保管庫',
  tournamentsBtn: '大会',
  walletModalTitle: 'Web3 ウォレットアカウント & USD ($) 残高',
  walletOnlyTitle: '暗号資産ウォレット接続によるアカウント登録・ログイン',
  walletOnlyDesc:
    'アカウント作成・ログインは Polygon ウォレット（Trust Wallet / MetaMask / WalletConnect）接続のみで行います。',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: 'ウォレットを接続し、司令官名を保存しました。',
  walletLinkedMsg: '暗号資産ウォレットと司令官名をアカウントに連携しました。',
  walletNotDetectedMsg: 'ブラウザにウォレットが見つかりません。拡張機能またはモバイルアプリをご利用ください。',
  walletConnectProjectHint: 'QR接続用の WalletConnect Project ID を入力するか、Trust Wallet / MetaMask をご使用ください。',
  connectWalletFirstErr: '先に Trust Wallet、MetaMask、または WalletConnect を接続してください。',
  mobileDappLabel: 'モバイル DApp',
  internalBalanceLabel: 'ゲーム内 USD 残高 ($)',
  depositTitle: 'Polygon (POL) で USD ($) を購入',
  depositMinHint: 'Polygon Mainnet の POL 送金のみ対応し、リアルタイム価格で USD に換算されます。',
  minTopUpErr: '最低チャージ額は $1.00 です。',
  polPriceUnavailableErr: 'POL/USD レートを取得できません。更新ボタンを押してください。',
  polTxSentMsg: '{pol} POL を送信しました！5承認後に検証ボタンを押してください。',
  connectSenderWalletErr: '送金元ウォレットを先に接続してください。',
  polDepositVerifiedMsg: 'Polygon 上の {pol} POL 入金を確認し、USD を付与しました。',
  verifyDepositBtn: 'POL トランザクション検証',
  sendUsdcDepositBtn: 'Polygon POL で支払う',
  withdrawTitle: '出金 ($5–$2,000 / 日)',
  withdrawRangeErr: '出金額は $5 〜 $2,000 の範囲にしてください。',
  invalidPolygonAddressErr: '有効な 0x Polygon アドレスを入力してください。',
  withdrawQueuedReviewMsg: '出金申請を受け付けました（6時間のセキュリティ確認）。',
  withdrawQueuedOkMsg: '出金申請が完了しました。',
  requestWithdrawBtn: '出金を申請',
  ledgerHistoryTitle: '残高台帳履歴',
  noLedgerRows: '取引履歴はまだありません。',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'ウォレット切断',
  vaultTitle: '大会アイテム保管庫',
  p2pMarketTab: 'プレイヤー市場 (P2P)',
  p2pOnlyNotice: '市場での購入はアプリ内 USD ($) ウォレットから直接差し引かれ、デモ資源市場とは完全に分離されています。',
  p2pWalletBalanceLabel: 'USD ウォレット残高',
  p2pTopUpBtn: '残高チャージ',
  sellInMarketBtn: '市場へ出品する',
  submitListingBtn: '出品確定 ($)',
  cancelListingBtn: '出品取消',
  buyFromPlayerBtn: 'USDウォレットで購入',
  competitiveOnlyBadge: '大会専用アイテム',
  itemTypeMissile: '弾道ミサイル',
  itemTypeTank: '重戦車',
  itemTypeTroops: '戦闘ユニット',
  itemTypeToken: 'ゲームトークン',
  vaultTokenLabel: 'Randor トークン',
  emptyVaultText: 'このアイテムの保管庫保有数は 0 です。',
  emptyMarketText: '現在、プレイヤー市場に出品中のアイテムはありません。',
  sellerLabel: '出品者',
  vaultAuthToSellErr: '出品するには先にウォレットを接続してください。',
  vaultMinPriceErr: '販売価格は最低 $1.00 必要です。',
  vaultListedOkMsg: '保管庫から P2P 市場へ出品しました。',
  vaultCancelledMsg: '出品を取り消し、アイテムを保管庫へ戻しました。',
  marketAuthToBuyErr: '購入するには先にウォレットを接続し USD 残高をチャージしてください。',
  marketInsufficientBalanceErr: 'USD ウォレット残高 ({balance}) が購入価格 ({price}) に不足しています。',
  marketPurchasedOkMsg: 'USD ウォレットから「{title}」を購入し保管庫に追加しました。',
  tournamentsSectionTitle: '公式 Randor 大会',
  tournamentsMinPlayersRule: '各大会には登録期間と試合期間（4時間〜数日）があります。勝者は無料で再戦でき、敗者は再参加費が必要です。残存部隊・戦車・ミサイル・コインは保管庫へ保存されます。',
  tournamentPanelLabel: '大会',
  entryFeeLabel: '参加費',
  participantsCountLabel: '参加者',
  prizePoolLabel: '賞金総額',
  registerTournamentBtn: '参加費を支払う',
  registeredBadge: '参加登録済み',
  emptyTournamentsText: '現在受付中の大会はありません。',
  tournamentMaxLabel: '上限',
  tournamentWinnersLabel: '名入賞',
  tournamentInsufficientBalanceErr: 'ウォレット残高 ({balance}) が参加費 {fee} に不足しています。',
  tournamentRegisteredMsg: '「{title}」に登録しました。{min}名未満の場合は自動返金されます。',
  hourShort: '時間',
  minShort: '分',
  vaultCompetitiveNotice: '各アイテムは個別に管理され初期値は 0 です。大会モード専用でありデモでは使用できません。',
  authSignInTab: 'ログイン',
  authSignUpTab: '登録',
  authEmailLabel: 'メール',
  authPasswordLabel: 'パスワード',
  authSignInBtn: 'ログイン',
  authSignUpBtn: '作成',
  authSignOutBtn: 'ログアウト',
  hudCommandHeader: '司令部',
  hudDragToMove: 'ドラッグで移動',
  hudDockToSide: '端に戻す',
  hudExpand: '開く',
  hudCollapse: '折りたたむ',
  hudAllLandsBtn: '全領土',
  hudAllLandsTitle: '自領土全体を表示 [F]',
  hudToggleLandsViewTitle: '建設用の全領土ビューを切替',
  hudWorkerShortage: '労働者不足',
  hudPopArmyLabel: '軍隊',
  hudPopWorkersLabel: '労働者',
  hudPopEffLabel: '効率',
  hudTensionSkirmish: 'I · 局地戦',
  hudTensionIntense: 'II · 激戦',
  hudTensionTotalWar: 'III · 全面戦争',
  hudArmedMissilePrompt: '{label} 発射待機 ({range} {km})',
  hudPlaceMissilePrompt: '{label} → 領土内に設置',
  hudBuildPlacePrompt: '{label} 建設 → マップをクリック',
  pwaInstallBtn: 'アプリをインストール',
  pwaGuideBtn: 'スマホにインストール',
  pwaModalTitle: 'モバイル版インストール (Android / iOS)',
  pwaIosStep1: '1. Safari の共有 (Share) ボタンをタップします。',
  pwaIosStep2: '2.「ホーム画面に追加」を選ぶと全画面で遊べます。',
  pwaAndroidStep1: '1. Android Chrome の右上メニューを開きます。',
  pwaAndroidStep2: '2.「アプリをインストール」でオフラインデモに対応します。',
  pwaAckBtn: '了解',
  offlineBanner: 'オフライン — デモモード稼働中',
  systemMarketShopTab: 'システム市場',
  systemMarketOnlyNotice: 'サーバー設定価格でUSDウォレットからミサイル・部隊・戦車・コインを購入し、直接保管庫へ追加できます。',
  buyToVaultBtn: '購入して保管庫へ',
  systemPurchasedOkMsg: 'システム市場から「{title}」を購入し保管庫に追加しました。',
  deployInMatchBtn: '試合で使用',
  enterTournamentMatchBtn: '大会マッチへ出撃',
  resumeTournamentMatchBtn: '保存済み試合を再開',
  replayFreeWinnerBtn: '再戦する（勝者無料）',
  replayPaidLoserBtn: '再戦する（再参加費）',
  registrationWindowLabel: '登録期間',
  playWindowLabel: '試合期間',
  savedMatchBadge: '保存済み',
  vaultSavedSummaryText: '残存する部隊・戦車・ミサイル・コインがすべて保管庫に保存されました！',
  polPriceDbLabel: 'POL価格 (DB)',
  vaultAndMarketsHudBtn: '保管庫 / 市場',
  tournamentTimeLeftLabel: '大会期間',
  matchAutosavedNotice: '大会の進行状況は自動保存され、復帰時に続きからプレイできます。',
  reentryFeeLabel: '再参加費',
  winnerFreeReplayBadge: '勝者 · 無料再戦',
  loserPaidReplayBadge: '敗者 · 再参加費必要',
  tournamentWaitPlayWindowMsg: '登録終了後に試合開始',
  vaultDeployedMsg: '保管庫から「{title}」を戦場に投入しました！',
  emptySystemMarketText: 'データベースにシステム市場の商品・価格がまだ登録されていません。',
  goToSystemMarketBtn: 'システム市場で購入',
  donateBtn: '寄付 (10+ POL)',
  donateModalTitle: 'Randor を支援 · Polygon 寄付',
  donateSubtitle: 'Polygon ウォレットを接続して、DB設定の受取ウォレットへ 10 POL 以上を寄付できます。',
  donateAmountPolLabel: '寄付額 (最小 10 POL)',
  donateNoteLabel: 'メモ (任意)',
  donateSendBtn: 'ウォレットで寄付を送信',
  donateVerifyHashBtn: '寄付 TxHash を確認',
  donateMinError: '最小寄付額は 10 POL です。',
  donateSuccessMsg: 'ありがとうございます！{pol} POL の寄付が確認されました。',
  recentDonationsTitle: '最近の寄付履歴',
  treasuryNotConfiguredMsg: 'DB に Polygon 受取ウォレットアドレスがまだ設定されていません。',
  burnForDemoBtn: 'デモ保管庫へ焼却転送',
  burnSuccessMsg: 'アイテムを焼却し、デモ保管庫へ転送しました！',
  demoVaultTab: 'デモ保管庫',
  demoVaultEmptyText: 'デモ保管庫は空です。メイン保管庫でアイテムを焼却するとデモ戦で使用できます。',
  deployInDemoBtn: 'デモで使用',
  saveDemoGameBtn: 'ゲームを保存',
  demoSavedBadge: '保存しました！',
  resumeSavedDemoBtn: '保存済みデモ戦を再開',
  savedDemoInfoText: '保存戦局 · 敵 {enemies} 勢力 · {time}',
  discardSavedDemoBtn: 'セーブ削除',
  withdrawalHistoryTitle: '出金申請履歴',
  withdrawalEmptyHistory: '出金申請はまだありません。',
  systemDbPricePending: 'DB 価格未設定',
};

const DE: TranslationBundle = {
  brandTitle: 'Randor · 2D Strategie',
  brandSubtitle: 'RANDOR · 2D RTS',
  breathingTag: 'Wirtschaft & Strategie',
  hardTag: 'Fest: Schwer · Jeder gegen Jeden',
  platformTag: 'Mobil & Web',
  languageSelectorLabel: 'Sprache:',
  chooseFlag: 'Kommandanten-Banner:',
  dynamicWorldHint: 'Karte, KI-Strategien & Wirtschaft ändern sich jedes Spiel',
  difficultyTitle: 'Schwierigkeit:',
  diffNormal: 'Normal',
  diffHard: 'Schwer',
  diffBrutal: 'Brutal',
  demoHeading: 'Einzelspieler-Gefecht',
  demoBadge: 'Panzer $110.000',
  demoDesc:
    'Panzer $110.000, Truppen $2.500–$14.000. Baue 3D-Mauern & Gräben, starte strategische Raketen und handle Ressourcen.',
  demoUsernameLabel: 'Kommandanten-Name',
  usernameGateDesc:
    'Dieser Name wird dauerhaft gespeichert, im Wallet angezeigt und beim Verbinden deiner Krypto-Wallet in deinem Konto gesichert.',
  usernameGateSubmit: 'Namen speichern & Menü öffnen',
  usernameInvalidMin: 'Bitte gültigen Namen eingeben (mind. 2 Zeichen).',
  usernameInvalidGeneric: 'Ungültiger Name.',
  demoEnemyLabel: 'Feindliche Burgen (1–5 · max. 6)',
  enemyCountRangeError: 'Anzahl der Gegner muss zwischen 1 und {max} liegen.',
  startDemoBtn: 'Gefecht starten',
  water: 'Wasser',
  wheat: 'Weizen',
  wood: 'Holz',
  stone: 'Stein',
  army: 'Armee',
  enemiesLabel: 'Gegner',
  gameDollarsLabel: 'Spiel-$',
  timeLabel: 'Zeit',
  house: 'Haus',
  apartment: 'Turm',
  barracks: 'Kaserne',
  farm: 'Farm',
  quarry: 'Steinbruch',
  wall: '3D-Mauer',
  trench: 'Schützengraben',
  demolishBtn: 'Abreißen',
  missile1: 'Taktik-Rakete I',
  missile2: 'Ballistik-Rakete II',
  missile3: 'Strategie-ICBM III',
  missilesLabel: 'Raketen',
  populationLabel: 'Bevölk.',
  transferToAllyBtn: 'An Verbündeten senden',
  kmLabel: 'km',
  rifleSquare: 'Schütze',
  rifleDiamond: 'Jäger',
  rifleScout: 'Späher',
  rifleElite: 'Garde',
  bomber: 'Werfer',
  flagBearer: 'Fahnenträger',
  tank: 'Panzer',
  territoryAreaLabel: 'Gebiet',
  selectAllArmy: 'Alle Einheiten [Ctrl+A]',
  cancelBuild: 'Abbrechen',
  diplomacyBtn: 'Diplomatie',
  marketBtn: 'Marktplatz',
  diplomacyTitle: 'Diplomatie: Frieden (bis 10 Min) & Bündnis',
  marketTitle: 'Ressourcen-Markt',
  timedPeace: 'Befristeter Frieden (1–10 Min)',
  permanentAlliance: 'Dauerhaftes Bündnis',
  breakPact: 'Vertrag kündigen',
  peaceMinutes: 'Dauer (Min)',
  signPeaceBtn: 'Frieden schließen',
  signAllianceBtn: 'Bündnis schließen',
  statusWar: 'Im Krieg',
  statusPeace: 'Frieden aktiv',
  statusAlliance: 'Verbündet',
  statusDefeated: 'Zerstört',
  diplomacyLockedNotice:
    'Finales Duell (2 Verbleibende): Alle Verträge sind vollständig aufgelöst und neue Pakte gesperrt, bis nur 1 Sieger bleibt.',
  systemMarketTab: 'Systemhandel',
  sellBtn: 'Verkaufen',
  buyBtn: 'Kaufen',
  quantityLabel: 'Menge',
  pauseTitle: 'Pausiert',
  resumeBtn: 'Fortsetzen',
  restartBtn: 'Neue Karte',
  backToTitleBtn: 'Hauptmenü',
  victoryTitle: 'Randor Gesamtsieg!',
  defeatTitle: 'Deine Burg ist gefallen',
  playAgainBtn: 'Nochmal spielen',
  controlsHint: 'Mobil: Ziehen / Zoomen · PC: WASD oder Maus · P: Pause',
  tabBuild: 'Bau',
  tabArmy: 'Armee',
  tabTactics: 'Taktik',
  tabDiplomacy: 'Frieden',
  tabMarket: 'Markt',
  myCastle: 'Meine Burg',
  toolCommand: 'Befehl',
  toolPan: 'Karte',
  plantedFlag: 'Feste Flagge',
  plantFlagBtn: 'Flagge setzen (Land fixieren)',
  buildCastleFromFlagBtn: 'Burg bauen',
  flagBearerSelectedLabel: 'Fahnenträger',
  freeLabel: 'Gratis',
  walletBtn: 'Wallet',
  vaultBtn: 'Tresor',
  tournamentsBtn: 'Turniere',
  walletModalTitle: 'Web3-Wallet-Konto & USD ($)-Guthaben',
  walletOnlyTitle: 'Kontoerstellung & Login nur per Krypto-Wallet',
  walletOnlyDesc:
    'Konten werden ausschließlich durch Verbinden einer Polygon-Wallet (Trust Wallet, MetaMask oder WalletConnect) mit deinem Kommandanten-Namen erstellt.',
  connectMetaMask: 'MetaMask',
  connectTrustWallet: 'Trust Wallet',
  connectWalletConnect: 'WalletConnect',
  walletConnectedMsg: 'Wallet verbunden und Name gespeichert.',
  walletLinkedMsg: 'Web3-Wallet & Name kryptografisch mit deinem Konto verknüpft.',
  walletNotDetectedMsg:
    'Gewählte Wallet wurde im Browser nicht erkannt. Erweiterung installieren oder Mobil-Link öffnen.',
  walletConnectProjectHint:
    'WalletConnect Project ID für QR eingeben oder Trust Wallet / MetaMask nutzen.',
  connectWalletFirstErr: 'Bitte zuerst Trust Wallet, MetaMask oder WalletConnect verbinden.',
  mobileDappLabel: 'Mobil-DApp',
  internalBalanceLabel: 'Spiel-Wallet-Guthaben ($ USD)',
  depositTitle: 'USD ($) mit Polygon (POL) aufladen',
  depositMinHint:
    'USD-Einzahlungen laufen ausschließlich über Polygon Mainnet mit nativem POL zum Live-Kurs.',
  minTopUpErr: 'Mindesteinzahlung beträgt $1,00.',
  polPriceUnavailableErr: 'Live-POL-Preis nicht verfügbar. Bitte Kurs aktualisieren.',
  polTxSentMsg: '{pol} POL an Schatzkammer gesendet! Nach 5 Polygon-Bestätigungen prüfen.',
  connectSenderWalletErr: 'Bitte zuerst Absender-Wallet verbinden.',
  polDepositVerifiedMsg: 'Polygon {pol} POL Einzahlung bestätigt und USD gutgeschrieben.',
  verifyDepositBtn: 'POL TxHash prüfen',
  sendUsdcDepositBtn: 'Mit Polygon POL zahlen',
  withdrawTitle: 'Auszahlung ($5–$2.000 / Tag)',
  withdrawRangeErr: 'Auszahlung muss zwischen $5 und $2.000 liegen.',
  invalidPolygonAddressErr: 'Gültige 0x-Polygon-Adresse eingeben.',
  withdrawQueuedReviewMsg: 'Auszahlung in 6-Stunden-Sicherheitsprüfung eingereiht.',
  withdrawQueuedOkMsg: 'Auszahlungsantrag erfolgreich eingereicht.',
  requestWithdrawBtn: 'Auszahlung anfordern',
  ledgerHistoryTitle: 'Transaktionsbuch',
  noLedgerRows: 'Noch keine Transaktionen vorhanden.',
  previewTestnetCreditBtn: '',
  disconnectWalletBtn: 'Wallet trennen',
  vaultTitle: 'Wettkampf-Tresor',
  p2pMarketTab: 'Spieler-Markt (P2P)',
  p2pOnlyNotice:
    'In-App-Käufe auf dem P2P-Markt werden direkt von deinem USD ($)-Wallet abgebucht und sind strikt vom Demo-Ressourcenmarkt getrennt.',
  p2pWalletBalanceLabel: 'USD-Wallet-Guthaben',
  p2pTopUpBtn: 'Wallet aufladen',
  sellInMarketBtn: 'Auf Markt anbieten',
  submitListingBtn: 'Angebot posten ($)',
  cancelListingBtn: 'Angebot abbrechen',
  buyFromPlayerBtn: 'Mit USD-Wallet kaufen',
  competitiveOnlyBadge: 'Nur Turniermodus',
  itemTypeMissile: 'Ballistik-Rakete',
  itemTypeTank: 'Kampfpanzer',
  itemTypeTroops: 'Kampfeinheit',
  itemTypeToken: 'Spiel-Token',
  vaultTokenLabel: 'Randor-Token',
  emptyVaultText: 'Aktueller Bestand dieses Items im Tresor ist 0.',
  emptyMarketText: 'Derzeit gibt es keine aktiven Spielerangebote auf dem P2P-Markt.',
  sellerLabel: 'Verkäufer',
  vaultAuthToSellErr: 'Verbinde zuerst deine Wallet, um Items auf dem Markt anzubieten.',
  vaultMinPriceErr: 'Angebotspreis muss mindestens $1,00 betragen.',
  vaultListedOkMsg: 'Item vom Tresor auf den P2P-Markt übertragen.',
  vaultCancelledMsg: 'Angebot storniert, Item zurück im Tresor.',
  marketAuthToBuyErr: 'Verbinde zuerst deine Wallet und lade USD-Guthaben auf.',
  marketInsufficientBalanceErr: 'USD-Guthaben ({balance}) reicht nicht für Kaufpreis ({price}).',
  marketPurchasedOkMsg: '„{title}“ mit USD-Wallet gekauft und in deinen Tresor gelegt.',
  tournamentsSectionTitle: 'Offizielle Randor-Turniere',
  tournamentsMinPlayersRule:
    'Turniere haben feste Anmelde- & Spielzeiten (4 Stunden bis mehrere Tage). Sieger spielen gratis erneut; Verlierer zahlen die Re-Entry-Gebühr. Verbleibende Truppen, Panzer, Raketen & Münzen werden im Tresor gespeichert.',
  tournamentPanelLabel: 'Turnier',
  entryFeeLabel: 'Startgeld',
  participantsCountLabel: 'Teilnehmer',
  prizePoolLabel: 'Preispool',
  registerTournamentBtn: 'Zahlen & Beitreten',
  registeredBadge: 'Registriert',
  emptyTournamentsText: 'Derzeit sind keine Turniere geöffnet.',
  tournamentMaxLabel: 'max.',
  tournamentWinnersLabel: 'Gewinner',
  tournamentInsufficientBalanceErr: 'Wallet-Guthaben ({balance}) reicht nicht für {fee}.',
  tournamentRegisteredMsg:
    'Für „{title}“ angemeldet. Bei unter {min} Spielern automatische Erstattung.',
  hourShort: 'Std',
  minShort: 'Min',
  vaultCompetitiveNotice:
    'Jedes Turnier-Item hat einen eigenen Slot (Standard 0) und gilt nur im Wettkampfmodus (nicht in der Demo).',
  authSignInTab: 'Login',
  authSignUpTab: 'Registrieren',
  authEmailLabel: 'E-Mail',
  authPasswordLabel: 'Passwort',
  authSignInBtn: 'Login',
  authSignUpBtn: 'Erstellen',
  authSignOutBtn: 'Abmelden',
  hudCommandHeader: 'Kommando',
  hudDragToMove: 'Ziehen zum Verschieben',
  hudDockToSide: 'An Rand andocken',
  hudExpand: 'Aufklappen',
  hudCollapse: 'Einklappen',
  hudAllLandsBtn: 'Alle Gebiete',
  hudAllLandsTitle: 'Eigenes Gebiet vollständig zeigen [F]',
  hudToggleLandsViewTitle: 'Gesamtansicht eigener Gebiete zum Bauen umschalten',
  hudWorkerShortage: 'Arbeitermangel',
  hudPopArmyLabel: 'Armee',
  hudPopWorkersLabel: 'Arbeiter',
  hudPopEffLabel: 'Effizienz',
  hudTensionSkirmish: 'I · Scharmützel',
  hudTensionIntense: 'II · Intensiv',
  hudTensionTotalWar: 'III · Totaler Krieg',
  hudArmedMissilePrompt: '{label} feuerbereit ({range} {km})',
  hudPlaceMissilePrompt: '{label} → Im Gebiet platzieren',
  hudBuildPlacePrompt: '{label} bauen → Karte anklicken',
  pwaInstallBtn: 'App installieren',
  pwaGuideBtn: 'Auf Mobilgerät installieren',
  pwaModalTitle: 'Mobilversion installieren (Android / iOS)',
  pwaIosStep1: '1. Tippe in Safari auf „Teilen“.',
  pwaIosStep2: '2. Wähle „Zum Home-Bildschirm“ für Vollbildmodus.',
  pwaAndroidStep1: '1. Öffne in Android-Chrome das Drei-Punkte-Menü.',
  pwaAndroidStep2: '2. Tippe auf „App installieren“ für Offline-Demo-Support.',
  pwaAckBtn: 'Verstanden',
  offlineBanner: 'Offline-Modus — Demo aktiv',
  systemMarketShopTab: 'System-Markt',
  systemMarketOnlyNotice:
    'Kaufe Raketen, Truppen, Panzer & Münzpakete zum Server-Preis mit deinem USD-Wallet — direkt in den Tresor.',
  buyToVaultBtn: 'In Tresor kaufen',
  systemPurchasedOkMsg: '„{title}“ im System-Markt gekauft und im Tresor gespeichert.',
  deployInMatchBtn: 'Im Match einsetzen',
  enterTournamentMatchBtn: 'Turnier-Match starten',
  resumeTournamentMatchBtn: 'Gespeichertes Match fortsetzen',
  replayFreeWinnerBtn: 'Erneut spielen (Sieger gratis)',
  replayPaidLoserBtn: 'Erneut spielen (Re-Entry zahlen)',
  registrationWindowLabel: 'Anmeldung',
  playWindowLabel: 'Spielzeit',
  savedMatchBadge: 'Gespeichert',
  vaultSavedSummaryText:
    'Alle überlebenden Truppen, Panzer, Raketen und Münzen wurden im Tresor gespeichert!',
  polPriceDbLabel: 'POL-Kurs (DB)',
  vaultAndMarketsHudBtn: 'Tresor / Märkte',
  tournamentTimeLeftLabel: 'Turnierzeit',
  matchAutosavedNotice:
    'Dein Turnierfortschritt wird automatisch gespeichert und beim Zurückkehren fortgesetzt.',
  reentryFeeLabel: 'Re-Entry',
  winnerFreeReplayBadge: 'Sieger · Gratis erneut spielen',
  loserPaidReplayBadge: 'Verlierer · Re-Entry erforderlich',
  tournamentWaitPlayWindowMsg: 'Match startet nach Anmeldeschluss',
  vaultDeployedMsg: '„{title}“ aus dem Tresor eingesetzt!',
  emptySystemMarketText: 'In der Datenbank sind noch keine System-Markt-Artikel und Preise hinterlegt.',
  goToSystemMarketBtn: 'Im System-Markt kaufen',
  donateBtn: 'Spenden (10+ POL)',
  donateModalTitle: 'Randor unterstützen · Polygon-Spende',
  donateSubtitle: 'Verbinde deine Polygon-Wallet und sende mindestens 10 POL an die in der Datenbank hinterlegte Empfangsadresse.',
  donateAmountPolLabel: 'Spendenbetrag (Min. 10 POL)',
  donateNoteLabel: 'Notiz (optional)',
  donateSendBtn: 'Spende per Wallet senden',
  donateVerifyHashBtn: 'Spenden-TxHash prüfen',
  donateMinError: 'Mindestspende beträgt 10 POL.',
  donateSuccessMsg: 'Danke! Verifizierte Spende über {pol} POL gespeichert.',
  recentDonationsTitle: 'Letzte verifizierte Spenden',
  treasuryNotConfiguredMsg: 'Polygon-Empfangsadresse ist in der Datenbank noch nicht konfiguriert.',
  burnForDemoBtn: 'Für Demo verbrennen',
  burnSuccessMsg: 'Objekt verbrannt und in den Demo-Tresor übertragen!',
  demoVaultTab: 'Demo-Tresor',
  demoVaultEmptyText: 'Der Demo-Tresor ist leer. Verbrenne ein Objekt aus dem Haupt-Tresor, um es im Demo-Kampf einzusetzen.',
  deployInDemoBtn: 'In Demo einsetzen',
  saveDemoGameBtn: 'Spiel speichern',
  demoSavedBadge: 'Gespeichert!',
  resumeSavedDemoBtn: 'Gespeicherte Demo-Schlacht fortsetzen',
  savedDemoInfoText: 'Gespeichert · {enemies} Gegner · {time}',
  discardSavedDemoBtn: 'Speicherstand löschen',
  withdrawalHistoryTitle: 'Auszahlungsanträge',
  withdrawalEmptyHistory: 'Noch keine Auszahlungsanträge gestellt.',
  systemDbPricePending: 'DB-Preis ausstehend',
};

export const TRANSLATIONS: Record<LanguageCode, TranslationBundle> = {
  fa: FA,
  en: EN,
  ru: RU,
  uk: UK,
  zh: ZH,
  ja: JA,
  de: DE,
};

export function t(lang: LanguageCode): TranslationBundle {
  return TRANSLATIONS[lang] ?? FA;
}

const CREST_LABELS: Record<CrestId, Record<LanguageCode, string>> = {
  crest5: { fa: 'صلیب آبی', en: 'Blue Cross', ru: 'Синий крест', uk: 'Синій хрест', zh: '蓝十字', ja: '青い十字', de: 'Blaues Kreuz' },
  crest1: { fa: 'شیر سرخ', en: 'Crimson Lion', ru: 'Алый лев', uk: 'Багряний лев', zh: '赤红雄狮', ja: '紅蓮の獅子', de: 'Roter Löwe' },
  crest2: { fa: 'عقاب نارنجی', en: 'Amber Eagle', ru: 'Янтарный орёл', uk: 'Бурштиновий орел', zh: '琥珀雄鹰', ja: '琥珀の鷲', de: 'Bernsteinadler' },
  crest3: { fa: 'نشان سبز', en: 'Emerald Crest', ru: 'Изумрудный щит', uk: 'Смарагдовий щит', zh: '翡翠纹章', ja: '翠の紋章', de: 'Smaragdwappen' },
  crest4: { fa: 'گاو فیروزه‌ای', en: 'Teal Bull', ru: 'Бирюзовый бык', uk: 'Бірюзовий бик', zh: '青牛徽记', ja: '碧の猛牛', de: 'Türkis-Stier' },
  crest6: { fa: 'زنبق زرشکی', en: 'Ruby Fleur', ru: 'Рубиновая лилия', uk: 'Рубінова лілія', zh: '红宝石鸢尾', ja: '紅玉の百合', de: 'Rubin-Lilie' },
  crest7: { fa: 'برج بنفش', en: 'Violet Rook', ru: 'Фиолетовая башня', uk: 'Фіолетова вежа', zh: '紫罗兰堡垒', ja: '紫の城塔', de: 'Violetter Turm' },
  crest8: { fa: 'باروی سرخابی', en: 'Magenta Bastion', ru: 'Пурпурный бастион', uk: 'Пурпуровий бастіон', zh: '品红棱堡', ja: '紅紫の要塞', de: 'Magenta-Bastion' },
  crest9: { fa: 'شطرنجی طلایی', en: 'Gold Checkers', ru: 'Золотой щит', uk: 'Золотий щит', zh: '金格纹章', ja: '黄金市松', de: 'Goldkaro' },
  crest10: { fa: 'اژدهای خاکستری', en: 'Iron Dragon', ru: 'Железный дракон', uk: 'Залізний дракон', zh: '铁灰巨龙', ja: '鉄竜', de: 'Eisendrache' },
  crest0: { fa: 'شطرنجی سیاه', en: 'Obsidian Banner', ru: 'Чёрный стяг', uk: 'Чорний стяг', zh: '黑曜战旗', ja: '黒曜の旗', de: 'Obsidianbanner' },
  black_knight: { fa: 'شوالیه جمجمه', en: 'Skull Knight', ru: 'Рыцарь черепа', uk: 'Лицар черепа', zh: '骷髅骑士', ja: '骸骨騎士', de: 'Schädelritter' },
  white_knight: { fa: 'تک‌شاخ طلایی', en: 'Golden Unicorn', ru: 'Золотой единорог', uk: 'Золотий єдиноріг', zh: '黄金独角兽', ja: '黄金一角獣', de: 'Goldenes Einhorn' },
};

export function getCrestLabel(id: CrestId, lang: LanguageCode): string {
  return CREST_LABELS[id]?.[lang] ?? CREST_LABELS[id]?.en ?? id;
}

export function getBuildingLabel(kind: BuildingKind, lang: LanguageCode): string {
  const b = t(lang);
  switch (kind) {
    case 'castle': return b.myCastle;
    case 'house': return b.house;
    case 'apartment': return b.apartment;
    case 'barracks': return b.barracks;
    case 'farm': return b.farm;
    case 'quarry': return b.quarry;
    case 'wall': return b.wall;
    case 'trench': return b.trench;
    case 'planted_flag': return b.plantedFlag;
    default: return b.barracks;
  }
}

export function getMissileLabel(kind: MissileKind, lang: LanguageCode): string {
  const b = t(lang);
  if (kind === 'missile_1') return b.missile1;
  if (kind === 'missile_2') return b.missile2;
  return b.missile3;
}

export function getUnitLabel(kind: UnitKind, lang: LanguageCode): string {
  const b = t(lang);
  switch (kind) {
    case 'rifle_square': return b.rifleSquare;
    case 'rifle_diamond': return b.rifleDiamond;
    case 'rifle_scout': return b.rifleScout;
    case 'rifle_elite': return b.rifleElite;
    case 'bomber': return b.bomber;
    case 'flag_bearer': return b.flagBearer;
    case 'tank': return b.tank;
    default: return b.army;
  }
}

export function getTensionLabel(phase: TensionPhase, lang: LanguageCode): string {
  const b = t(lang);
  if (phase === 'skirmish') return b.hudTensionSkirmish;
  if (phase === 'intense') return b.hudTensionIntense;
  return b.hudTensionTotalWar;
}

const FACTION_META_LOCALIZED: Record<Faction, Record<LanguageCode, string>> = {
  player: { fa: 'شما', en: 'You', ru: 'Вы', uk: 'Ви', zh: '己方', ja: '自軍', de: 'Du' },
  enemy_1: { fa: 'سرخ', en: 'Crimson', ru: 'Алый', uk: 'Багряний', zh: '赤红', ja: '紅蓮', de: 'Karmin' },
  enemy_2: { fa: 'بنفش', en: 'Violet', ru: 'Фиолетовый', uk: 'Фіолетовий', zh: '紫罗兰', ja: '紫苑', de: 'Violett' },
  enemy_3: { fa: 'کهربایی', en: 'Amber', ru: 'Янтарный', uk: 'Бурштиновий', zh: '琥珀', ja: '琥珀', de: 'Bernstein' },
  enemy_4: { fa: 'سبز تیره', en: 'Emerald', ru: 'Изумруд', uk: 'Смарагд', zh: '深绿', ja: '深緑', de: 'Smaragd' },
  enemy_5: { fa: 'زرشکی', en: 'Ruby', ru: 'Рубин', uk: 'Рубін', zh: '深红', ja: '深紅', de: 'Rubin' },
  enemy_6: { fa: 'فیروزه‌ای', en: 'Teal', ru: 'Бирюзовый', uk: 'Бірюзовий', zh: '青碧', ja: '青緑', de: 'Türkis' },
  enemy_7: { fa: 'نیلی', en: 'Indigo', ru: 'Индиго', uk: 'Індиго', zh: '靛蓝', ja: '藍色', de: 'Indigo' },
  enemy_8: { fa: 'نارنجی', en: 'Orange', ru: 'Оранжевый', uk: 'Помаранчевий', zh: '橙焰', ja: '橙炎', de: 'Orange' },
  enemy_9: { fa: 'خاکستری', en: 'Slate', ru: 'Сталь', uk: 'Сталь', zh: '铁灰', ja: '鋼鉄', de: 'Schiefer' },
  enemy_10: { fa: 'قهوه‌ای', en: 'Bronze', ru: 'Бронза', uk: 'Бронза', zh: '古铜', ja: '青銅', de: 'Bronze' },
  enemy_11: { fa: 'سرمه‌ای', en: 'Navy', ru: 'Флот', uk: 'Флот', zh: '藏青', ja: '紺碧', de: 'Marine' },
  enemy_12: { fa: 'ارغوانی', en: 'Plum', ru: 'Пурпур', uk: 'Пурпур', zh: '紫晶', ja: '紫水晶', de: 'Purpur' },
};

const BASE_NAME_PREFIXES: Record<LanguageCode, string> = {
  fa: 'پایگاه',
  en: 'Base',
  ru: 'База',
  uk: 'База',
  zh: '基地',
  ja: '基地',
  de: 'Basis',
};

const FA_TO_BUILDING_KIND: Array<[string, BuildingKind]> = [
  ['قلعه فرماندهی', 'castle'],
  ['خانه مسکونی', 'house'],
  ['برج مسکونی', 'apartment'],
  ['پادگان نظامی', 'barracks'],
  ['مزرعه گندم و چاه آب', 'farm'],
  ['کارگاه چوب و سنگ', 'quarry'],
  ['دیوار دفاعی سه‌بعدی', 'wall'],
  ['سنگر جبهه (گونی)', 'trench'],
  ['پرچم ثابت قلمرو', 'planted_flag'],
];

const FA_TO_UNIT_KIND: Array<[string, UnitKind]> = [
  ['تفنگدار خط مقدم', 'rifle_square'],
  ['تکاور الماس', 'rifle_diamond'],
  ['پیشرو سریع', 'rifle_scout'],
  ['گارد ویژه آبی', 'rifle_elite'],
  ['توپ‌انداز (بمب‌افکن)', 'bomber'],
  ['پرچمدار قلمرو', 'flag_bearer'],
  ['تانک زرهی سنگین', 'tank'],
];

const FA_TO_MISSILE_KIND: Array<[string, MissileKind]> = [
  ['موشک تاکتیکی ۱', 'missile_1'],
  ['موشک بالستیک ۲', 'missile_2'],
  ['موشک قاره‌پیمای ۳', 'missile_3'],
];

const FA_TO_BIOME: Array<[string, TerrainBiome]> = [
  ['دشت سرسبز', 'meadow'],
  ['فلات طلایی', 'steppe'],
  ['کوهستان سنگی', 'highland'],
  ['دره پرآب', 'riverlands'],
];

export function localizeFactionLabel(
  faction: Faction,
  lang: LanguageCode,
  customOrRaw?: string
): string {
  const numIdx = faction.startsWith('enemy_') ? Number(faction.replace('enemy_', '')) : 0;
  if (customOrRaw && !/[\u0600-\u06FF]/.test(customOrRaw)) {
    return customOrRaw;
  }
  if (lang === 'fa' && customOrRaw) return customOrRaw;
  const colorLabel = FACTION_META_LOCALIZED[faction]?.[lang] ?? FACTION_META_LOCALIZED[faction]?.en ?? faction;
  if (numIdx > 0 && lang !== 'fa') {
    return `${BASE_NAME_PREFIXES[lang]} ${colorLabel} #${numIdx}`;
  }
  return colorLabel;
}

export function localizeEntityLabel(raw: string, lang: LanguageCode): string {
  if (!raw || lang === 'fa') return raw;
  for (const fac of Object.keys(FACTION_META_LOCALIZED) as Faction[]) {
    if (raw === FACTION_META_LOCALIZED[fac].fa) {
      return FACTION_META_LOCALIZED[fac][lang] ?? FACTION_META_LOCALIZED[fac].en;
    }
  }
  if (raw === 'پادگان هم‌پیمان') {
    return t(lang).barracks;
  }
  for (const [fa, kind] of FA_TO_BUILDING_KIND) {
    if (raw === fa) return getBuildingLabel(kind, lang);
  }
  for (const [fa, kind] of FA_TO_UNIT_KIND) {
    if (raw === fa) return getUnitLabel(kind, lang);
  }
  for (const [fa, kind] of FA_TO_MISSILE_KIND) {
    if (raw === fa) return getMissileLabel(kind, lang);
  }
  for (const [fa, biome] of FA_TO_BIOME) {
    if (raw === fa) return getBiomeLabel(lang, biome);
  }
  // Base / Castle Persian names
  const baseIdx = raw.match(/^(?:پایگاه|دژ|پادگان)\s+(.+)$/);
  if (baseIdx) {
    const mapNames: Record<string, Record<LanguageCode, string>> = {
      عقاب: { fa: 'عقاب', en: 'Eagle', ru: 'Орёл', uk: 'Орел', zh: '雄鹰', ja: 'イーグル', de: 'Adler' },
      رستم: { fa: 'رستم', en: 'Rostam', ru: 'Ростам', uk: 'Ростам', zh: '鲁斯塔姆', ja: 'ロスタム', de: 'Rostam' },
      البرز: { fa: 'البرز', en: 'Alborz', ru: 'Альборз', uk: 'Альборз', zh: '厄尔布尔士', ja: 'アルボルズ', de: 'Alborz' },
      کاوه: { fa: 'کاوه', en: 'Kaveh', ru: 'Каве', uk: 'Каве', zh: '卡维', ja: 'カーヴェ', de: 'Kaveh' },
      توفان: { fa: 'توفان', en: 'Tempest', ru: 'Шторм', uk: 'Шторм', zh: '风暴', ja: 'テンペスト', de: 'Sturm' },
      سیمرغ: { fa: 'سیمرغ', en: 'Simurgh', ru: 'Симург', uk: 'Сімург', zh: '神鸟', ja: 'シームルグ', de: 'Simurgh' },
      زاگرس: { fa: 'زاگرس', en: 'Zagros', ru: 'Загрос', uk: 'Загрос', zh: '扎格罗斯', ja: 'ザグロス', de: 'Zagros' },
      سپهر: { fa: 'سپهر', en: 'Skyline', ru: 'Небо', uk: 'Небо', zh: '天穹', ja: 'スカイ', de: 'Horizont' },
      آذرخش: { fa: 'آذرخش', en: 'Thunder', ru: 'Молния', uk: 'Блискавка', zh: '雷霆', ja: 'サンダー', de: 'Blitz' },
      پارسیان: { fa: 'پارسیان', en: 'Persia', ru: 'Персия', uk: 'Персія', zh: '波斯', ja: 'ペルシャ', de: 'Persien' },
      آرش: { fa: 'آرش', en: 'Arash', ru: 'Араш', uk: 'Араш', zh: '阿拉什', ja: 'アラシュ', de: 'Arash' },
      خزر: { fa: 'خزر', en: 'Caspian', ru: 'Каспий', uk: 'Каспій', zh: '里海', ja: 'カスピ海', de: 'Kaspisch' },
      سهند: { fa: 'سهند', en: 'Sahand', ru: 'Саханд', uk: 'Саханд', zh: '萨汉德', ja: 'サハンド', de: 'Sahand' },
      شهاب: { fa: 'شهاب', en: 'Meteor', ru: 'Метеор', uk: 'Метеор', zh: '流星', ja: 'メテオ', de: 'Meteor' },
      پیروز: { fa: 'پیروز', en: 'Victor', ru: 'Победа', uk: 'Перемога', zh: '凯旋', ja: 'ビクター', de: 'Sieger' },
      دماوند: { fa: 'دماوند', en: 'Damavand', ru: 'Демавенд', uk: 'Демавенд', zh: '德马峰', ja: 'ダマーヴァンド', de: 'Damavand' },
      تندر: { fa: 'تندر', en: 'Bolt', ru: 'Гром', uk: 'Грім', zh: '霹雳', ja: 'サンダーボルト', de: 'Donner' },
      سبلان: { fa: 'سبلان', en: 'Sabalan', ru: 'Сабалан', uk: 'Сабалан', zh: '萨巴兰', ja: 'サバラン', de: 'Sabalan' },
      مهران: { fa: 'مهران', en: 'Mehran', ru: 'Мехран', uk: 'Мехран', zh: '梅赫兰', ja: 'メフラン', de: 'Mehran' },
      کیان: { fa: 'کیان', en: 'Kian', ru: 'Киан', uk: 'Кіан', zh: '基安', ja: 'キアン', de: 'Kian' },
    };
    const word = baseIdx[1].trim();
    const tr = mapNames[word]?.[lang] ?? mapNames[word]?.en ?? word;
    return `${BASE_NAME_PREFIXES[lang]} ${tr}`;
  }
  return raw;
}

const STATIC_ENGINE_MESSAGES: Record<string, Record<LanguageCode, string>> = {
  'برای کاشت پرچم ثابت یا ساخت قلعه جدید، از پرچمدار استفاده کنید.': {
    fa: 'برای کاشت پرچم ثابت یا ساخت قلعه جدید، از پرچمدار استفاده کنید.',
    en: 'Select a Flag Bearer to plant a fixed banner or construct a new castle.',
    ru: 'Используйте Знаменосца, чтобы установить флаг или построить новый замок.',
    uk: 'Використовуйте Прапороносця для встановлення прапора або будівництва замку.',
    zh: '请使用旗手插旗固定领土或建造新城堡。',
    ja: '固定軍旗の設置や新城建設には旗手を選択してください。',
    de: 'Wähle einen Fahnenträger, um eine Flagge zu setzen oder eine Burg zu bauen.',
  },
  'چوب یا سنگ کافی برای ساخت‌وساز ندارید.': {
    fa: 'چوب یا سنگ کافی برای ساخت‌وساز ندارید.',
    en: 'Insufficient Wood or Stone for construction.',
    ru: 'Недостаточно дерева или камня для строительства.',
    uk: 'Недостатньо дерева або каменю для будівництва.',
    zh: '建造所需的木材或石料不足。',
    ja: '建設に必要な木材または石材が不足しています。',
    de: 'Nicht genug Holz oder Stein für den Bau.',
  },
  'این موقعیت خارج از محدوده نقشه یا روی سازه/منبع دیگری قرار دارد.': {
    fa: 'این موقعیت خارج از محدوده نقشه یا روی سازه/منبع دیگری قرار دارد.',
    en: 'Location is outside the map or blocked by another structure/resource.',
    ru: 'Позиция за пределами карты или занята зданием/ресурсом.',
    uk: 'Позиція за межами мапи або зайнята будівлею/ресурсом.',
    zh: '该位置超出地图范围或已被建筑/资源占用。',
    ja: 'マップ範囲外、または他の建物・資源と重なっています。',
    de: 'Position außerhalb der Karte oder durch Gebäude/Ressource blockiert.',
  },
  'این موقعیت داخل قلمرو دشمن یا بسیار دور از مرزهای شماست.': {
    fa: 'این موقعیت داخل قلمرو دشمن یا بسیار دور از مرزهای شماست.',
    en: 'Cannot build inside enemy territory or too far from your borders.',
    ru: 'Нельзя строить на вражеской территории или слишком далеко от границы.',
    uk: 'Не можна будувати на ворожій території або занадто далеко від кордону.',
    zh: '不能建在敌方领土内或距离边界过远。',
    ja: '敵領土内または自領土から離れすぎた場所には建設できません。',
    de: 'Bau im Feindgebiet oder zu weit außerhalb deiner Grenze nicht möglich.',
  },
  'این موقعیت خارج از مرز قلمرو شما یا روی ساختمان دیگر است.': {
    fa: 'این موقعیت خارج از مرز قلمرو شما یا روی ساختمان دیگر است.',
    en: 'Build site must be inside your territory and clear of other buildings.',
    ru: 'Место постройки должно быть внутри вашей территории и свободно.',
    uk: 'Місце будівництва має бути всередині вашої території та вільним.',
    zh: '建造地点必须位于己方领土内且无其他建筑。',
    ja: '自領土内の空いた場所に建設してください。',
    de: 'Bauplatz muss in deinem Gebiet und frei von Gebäuden sein.',
  },
  'پرچمدار فعالی انتخاب نشده است.': {
    fa: 'پرچمدار فعالی انتخاب نشده است.',
    en: 'No active Flag Bearer selected.',
    ru: 'Не выбран активный Знаменосец.',
    uk: 'Не вибрано активного Прапороносця.',
    zh: '未选择有效的旗手。',
    ja: '有効な旗手が選択されていません。',
    de: 'Kein aktiver Fahnenträger ausgewählt.',
  },
  'روی منبع طبیعی نمی‌توان پرچم کاشت؛ کمی کنارتر بروید.': {
    fa: 'روی منبع طبیعی نمی‌توان پرچم کاشت؛ کمی کنارتر بروید.',
    en: 'Cannot plant a flag directly on a resource node; move slightly aside.',
    ru: 'Нельзя ставить знамя на ресурс — отойдите немного в сторону.',
    uk: 'Не можна ставити прапор на ресурс — відійдіть трохи вбік.',
    zh: '无法在资源点上插旗，请稍微移开。',
    ja: '資源ノードの上には軍旗を立てられません。少し移動してください。',
    de: 'Flagge kann nicht auf Ressourcen gesetzt werden; etwas versetzen.',
  },
  'این نقطه روی سازه دیگری قرار دارد؛ کمی جابه‌جا شوید.': {
    fa: 'این نقطه روی سازه دیگری قرار دارد؛ کمی جابه‌جا شوید.',
    en: 'Location overlaps another building; move slightly away.',
    ru: 'Место перекрывает другое здание — немного сместитесь.',
    uk: 'Місце перекриває іншу будівлю — трохи змістіться.',
    zh: '此位置与其他建筑重叠，请稍微移动。',
    ja: '他の建物と重なっています。少し移動してください。',
    de: 'Position überschneidet sich mit einem Gebäude.',
  },
  'پرچم ثابت در زمین کاشته شد! متراژ قلمرو تا زمان نابودی این پرچم توسط دشمن ثابت می‌ماند.': {
    fa: 'پرچم ثابت در زمین کاشته شد! متراژ قلمرو تا زمان نابودی این پرچم توسط دشمن ثابت می‌ماند.',
    en: 'Fixed flag planted! Territory area stays locked until enemies destroy it.',
    ru: 'Стационарное знамя установлено! Территория закреплена, пока враг не уничтожит его.',
    uk: 'Фіксований прапор встановлено! Територія закріплена, доки ворог не знищить його.',
    zh: '固定战旗已插下！领土面积将保持锁定直至战旗被摧毁。',
    ja: '固定軍旗を設置しました！破壊されるまで領土面積が維持されます。',
    de: 'Feste Flagge gesetzt! Das Gebiet bleibt gesichert, bis es zerstört wird.',
  },
  'درون قلمرو دشمن نمی‌توان قلعه ساخت.': {
    fa: 'درون قلمرو دشمن نمی‌توان قلعه ساخت.',
    en: 'Cannot build a castle inside enemy territory.',
    ru: 'Нельзя строить замок на вражеской территории.',
    uk: 'Не можна будувати замок на ворожій території.',
    zh: '无法在敌方领土内建造城堡。',
    ja: '敵領土内には城を建設できません。',
    de: 'Burg kann nicht im Feindgebiet gebaut werden.',
  },
  'پرچمدار روی منبع طبیعی است؛ برای ساخت قلعه به زمین باز بروید.': {
    fa: 'پرچمدار روی منبع طبیعی است؛ برای ساخت قلعه به زمین باز بروید.',
    en: 'Flag Bearer is standing on a resource node; move to open ground.',
    ru: 'Знаменосец на ресурсе — выйдите на открытую местность.',
    uk: 'Прапороносець на ресурсі — перейдіть на відкриту місцевість.',
    zh: '旗手位于资源点上，请前往空地建造城堡。',
    ja: '旗手が資源の上にあります。開けた場所へ移動してください。',
    de: 'Fahnenträger steht auf einer Ressource; auf freies Feld bewegen.',
  },
  'فضای کافی در اطراف پرچمدار نیست؛ به محل بازتری حرکت کنید.': {
    fa: 'فضای کافی در اطراف پرچمدار نیست؛ به محل بازتری حرکت کنید.',
    en: 'Not enough clear space around Flag Bearer to build a castle.',
    ru: 'Недостаточно места вокруг Знаменосца для постройки замка.',
    uk: 'Недостатньо місця навколо Прапороносця для будівництва замку.',
    zh: '旗手周围空间不足，请移动至更开阔区域。',
    ja: '周囲に城を建てるスペースが不足しています。',
    de: 'Nicht genügend freier Platz um den Fahnenträger für eine Burg.',
  },
  'قلعه جدید توسط پرچمدار در جبهه ساخته شد!': {
    fa: 'قلعه جدید توسط پرچمدار در جبهه ساخته شد!',
    en: 'New frontier castle constructed by your Flag Bearer!',
    ru: 'Знаменосец построил новый передовой замок!',
    uk: 'Прапороносець побудував новий передовий замок!',
    zh: '旗手已在前线建成新城堡！',
    ja: '旗手が前線に新しい城を建設しました！',
    de: 'Neue Frontburg durch Fahnenträger errichtet!',
  },
  'سازه مورد نظر یافت نشد.': {
    fa: 'سازه مورد نظر یافت نشد.',
    en: 'Target building not found.',
    ru: 'Здание не найдено.',
    uk: 'Будівлю не знайдено.',
    zh: '未找到目标建筑。',
    ja: '対象の建物が見つかりません。',
    de: 'Gebäude nicht gefunden.',
  },
  'فقط سازه‌های خودتان قابل تخریب هستند.': {
    fa: 'فقط سازه‌های خودتان قابل تخریب هستند.',
    en: 'Only your own structures can be demolished.',
    ru: 'Можно сносить только собственные постройки.',
    uk: 'Можна зносити лише власні будівлі.',
    zh: '只能拆除己方建筑。',
    ja: '自軍の建物のみ解体できます。',
    de: 'Nur eigene Gebäude können abgerissen werden.',
  },
  'قلعه فرماندهی قابل تخریب نیست.': {
    fa: 'قلعه فرماندهی قابل تخریب نیست.',
    en: 'Command Castle cannot be demolished.',
    ru: 'Командный замок нельзя снести.',
    uk: 'Командний замок не можна знести.',
    zh: '指挥主堡不可拆除。',
    ja: '司令城は解体できません。',
    de: 'Kommandoburg kann nicht abgerissen werden.',
  },
  'پرچم ثابت جمع‌آوری شد و متراژ اضافی آن برداشته شد.': {
    fa: 'پرچم ثابت جمع‌آوری شد و متراژ اضافی آن برداشته شد.',
    en: 'Planted flag packed up and bonus territory released.',
    ru: 'Флаг убран, дополнительная территория освобождена.',
    uk: 'Прапор прибрано, додаткова територія звільнена.',
    zh: '固定战旗已收回，额外领土已释放。',
    ja: '固定軍旗を撤収しました。',
    de: 'Feste Flagge eingeholt und Zusatzgebiet freigegeben.',
  },
  'قلعه فرماندهی فعال نیست.': {
    fa: 'قلعه فرماندهی فعال نیست.',
    en: 'No active Command Castle.',
    ru: 'Нет активного замка командования.',
    uk: 'Немає активного командного замку.',
    zh: '主堡未激活。',
    ja: '有効な自城がありません。',
    de: 'Keine aktive Kommandoburg.',
  },
  'محل استقرار موشک باید داخل قلمرو خودتان و دور از ساختمان‌ها باشد.': {
    fa: 'محل استقرار موشک باید داخل قلمرو خودتان و دور از ساختمان‌ها باشد.',
    en: 'Missile pad must be placed inside your territory away from buildings.',
    ru: 'Пусковая площадка должна быть на вашей территории вдали от зданий.',
    uk: 'Пусковий майданчик має бути на вашій території подалі від будівель.',
    zh: '导弹发射台必须部署在己方领土内且远离其他建筑。',
    ja: 'ミサイル発射台は建物から離れた自領土内に設置してください。',
    de: 'Raketenrampe muss im eigenen Gebiet abseits von Gebäuden platziert werden.',
  },
  'سکوی موشک فعال یافت نشد.': {
    fa: 'سکوی موشک فعال یافت نشد.',
    en: 'Active missile pad not found.',
    ru: 'Активная пусковая установка не найдена.',
    uk: 'Активну пускову установку не знайдено.',
    zh: '未找到可用的导弹发射台。',
    ja: '有効なミサイル発射台が見つかりません。',
    de: 'Aktive Raketenrampe nicht gefunden.',
  },
  'موشک آماده شلیک است؛ روی هدف کلیک کنید.': {
    fa: 'موشک آماده شلیک است؛ روی هدف کلیک کنید.',
    en: 'Missile armed — click target to launch.',
    ru: 'Ракета готова — нажмите на цель для запуска.',
    uk: 'Ракета готова — натисніть на ціль для запуску.',
    zh: '导弹已就绪 — 点击目标发射。',
    ja: 'ミサイル発射準備完了 — 目標をクリックしてください。',
    de: 'Rakete feuerbereit — Ziel zum Start anklicken.',
  },
  'انتخاب نیروها لغو شد.': {
    fa: 'انتخاب نیروها لغو شد.',
    en: 'Unit selection cleared.',
    ru: 'Выделение войск снято.',
    uk: 'Виділення військ знято.',
    zh: '已取消部队选择。',
    ja: '部隊選択を解除しました。',
    de: 'Einheitenauswahl aufgehoben.',
  },
  'نقطه تجمع پادگان تنظیم شد.': {
    fa: 'نقطه تجمع پادگان تنظیم شد.',
    en: 'Barracks rally point set.',
    ru: 'Точка сбора казармы задана.',
    uk: 'Точку збору казарми встановлено.',
    zh: '兵营集结点已设置。',
    ja: '兵舎の集合地点を設定しました。',
    de: 'Sammelpunkt der Kaserne gesetzt.',
  },
  'پادگان مقصد معتبر نیست.': {
    fa: 'پادگان مقصد معتبر نیست.',
    en: 'Destination barracks is invalid.',
    ru: 'Недопустимая казарма назначения.',
    uk: 'Неприпустима казарма призначення.',
    zh: '目标兵营无效。',
    ja: '送り先の兵舎が無効です。',
    de: 'Zielkaserne ist ungültig.',
  },
  'این پادگان متعلق به خودتان است.': {
    fa: 'این پادگان متعلق به خودتان است.',
    en: 'That barracks already belongs to you.',
    ru: 'Эта казарма уже принадлежит вам.',
    uk: 'Ця казарма вже належить вам.',
    zh: '该兵营已属于您自己。',
    ja: 'この兵舎はすでに自軍のものです。',
    de: 'Diese Kaserne gehört dir bereits.',
  },
  'ابتدا با این فرمانده پیمان صلح یا هم‌پیمانی ببندید.': {
    fa: 'ابتدا با این فرمانده پیمان صلح یا هم‌پیمانی ببندید.',
    en: 'Sign a peace pact or alliance with this commander first.',
    ru: 'Сначала заключите мир или союз с этим командиром.',
    uk: 'Спочатку укладіть мир або союз із цим командиром.',
    zh: '请先与该指挥官签订和平协议或同盟。',
    ja: '先にこの司令官と停戦または同盟を結んでください。',
    de: 'Schließe zuerst Frieden oder ein Bündnis mit diesem Kommandanten.',
  },
  'ابتدا نیروهای خود را انتخاب کنید.': {
    fa: 'ابتدا نیروهای خود را انتخاب کنید.',
    en: 'Select your units first.',
    ru: 'Сначала выберите свои войска.',
    uk: 'Спочатку виберіть свої війська.',
    zh: '请先选择己方部队。',
    ja: '先に自軍ユニットを選択してください。',
    de: 'Wähle zuerst deine Einheiten aus.',
  },
  'ابتدا یک پادگان فعال بسازید.': {
    fa: 'ابتدا یک پادگان فعال بسازید.',
    en: 'Build an active Barracks first.',
    ru: 'Сначала постройте активную казарму.',
    uk: 'Спочатку побудуйте активну казарму.',
    zh: '请先建造一座可用的兵营。',
    ja: '先に稼働中の兵舎を建設してください。',
    de: 'Baue zuerst eine aktive Kaserne.',
  },
  'پادگان انتخاب‌شده هنوز در حال تکمیل ساخت است؛ چند لحظه صبر کنید.': {
    fa: 'پادگان انتخاب‌شده هنوز در حال تکمیل ساخت است؛ چند لحظه صبر کنید.',
    en: 'Selected barracks is still under construction.',
    ru: 'Выбранная казарма ещё строится.',
    uk: 'Вибрана казарма ще будується.',
    zh: '所选兵营仍在建造中，请稍候。',
    ja: '選択した兵舎は現在建設中です。',
    de: 'Gewählte Kaserne befindet sich noch im Bau.',
  },
  'پادگان در حال ساخت است؛ چند لحظه صبر کنید.': {
    fa: 'پادگان در حال ساخت است؛ چند لحظه صبر کنید.',
    en: 'Barracks is still under construction.',
    ru: 'Казарма ещё строится.',
    uk: 'Казарма ще будується.',
    zh: '兵营仍在建造中，请稍候。',
    ja: '兵舎は建設中です。少しお待ちください。',
    de: 'Kaserne wird noch gebaut.',
  },
  'جمعیت آزاد کافی نیست! برای آموزش نیروهای جدید، خانه یا برج مسکونی بسازید.': {
    fa: 'جمعیت آزاد کافی نیست! برای آموزش نیروهای جدید، خانه یا برج مسکونی بسازید.',
    en: 'Not enough free population! Build Houses or Towers to train more troops.',
    ru: 'Не хватает свободного населения! Постройте Дома или Башни.',
    uk: 'Не вистачає вільного населення! Побудуйте Доми або Вежі.',
    zh: '空闲人口不足！请建造民居或高塔以训练新部队。',
    ja: '空き人口が不足しています！住宅や高層塔を建設してください。',
    de: 'Nicht genug freie Bevölkerung! Baue Häuser oder Türme.',
  },
  'منابع آب، گندم، چوب یا سنگ کافی نیست.': {
    fa: 'منابع آب، گندم، چوب یا سنگ کافی نیست.',
    en: 'Insufficient Water, Wheat, Wood, or Stone.',
    ru: 'Недостаточно воды, зерна, дерева или камня.',
    uk: 'Недостатньо води, зерна, дерева чи каменю.',
    zh: '水、小麦、木材或石料不足。',
    ja: '水・小麦・木材・石材のいずれかが不足しています。',
    de: 'Nicht genug Wasser, Weizen, Holz oder Stein.',
  },
  'تنش شدید نبرد! امواج زرهی و تانک‌ها در حرکت‌اند!': {
    fa: 'تنش شدید نبرد! امواج زرهی و تانک‌ها در حرکت‌اند!',
    en: 'Intense Escalation! Armored columns and tanks are advancing!',
    ru: 'Эскалация боя! Бронетанковые колонны в движении!',
    uk: 'Загострення бою! Бронетанкові колони наступають!',
    zh: '战局升级！装甲部队与坦克正在推进！',
    ja: '戦局激化！装甲部隊と重戦車が進軍中！',
    de: 'Intensive Eskalation! Panzerkolonnen rücken vor!',
  },
  'جنگ تمام‌عیار رندور! نبرد سرنوشت‌ساز قلعه‌ها!': {
    fa: 'جنگ تمام‌عیار رندور! نبرد سرنوشت‌ساز قلعه‌ها!',
    en: 'Randor Total War! Decisive clash of castles!',
    ru: 'Тотальная война Randor! Решающая битва замков!',
    uk: 'Тотальна війна Randor! Вирішальна битва замків!',
    zh: 'Randor 全面战争！主堡决战开启！',
    ja: 'Randor 全面戦争！城塞の決戦！',
    de: 'Randor Totaler Krieg! Entscheidende Schlacht der Burgen!',
  },
  'پرچم ثابت شما توسط دشمن نابود شد و متراژ زمین کاهش یافت!': {
    fa: 'پرچم ثابت شما توسط دشمن نابود شد و متراژ زمین کاهش یافت!',
    en: 'Your planted flag was destroyed and territory shrank!',
    ru: 'Ваше знамя уничтожено врагом, территория уменьшилась!',
    uk: 'Ваш прапор знищено ворогом, територія зменшилась!',
    zh: '己方固定战旗被敌军摧毁，领土面积缩小！',
    ja: '固定軍旗が敵に破壊され、領土が縮小しました！',
    de: 'Deine feste Flagge wurde zerstört — Gebiet geschrumpft!',
  },
  'پرچم ثابت شما با اصابت موشک نابود شد و متراژ زمین کاهش یافت!': {
    fa: 'پرچم ثابت شما با اصابت موشک نابود شد و متراژ زمین کاهش یافت!',
    en: 'Missile impact destroyed your planted flag — territory shrank!',
    ru: 'Ракета уничтожила ваше знамя, территория уменьшилась!',
    uk: 'Ракета знищила ваш прапор, територія зменшилась!',
    zh: '导弹摧毁了己方固定战旗，领土面积缩小！',
    ja: 'ミサイル着弾により固定軍旗が破壊されました！',
    de: 'Raketentreffer zerstörte deine feste Flagge — Gebiet geschrumpft!',
  },
  'تنها ۲ فرمانده در میدان باقی مانده‌اند! تمام پیمان‌ها به‌طور کامل فسخ شد و امکان عقد قرارداد جدید وجود ندارد.': {
    fa: 'تنها ۲ فرمانده در میدان باقی مانده‌اند! تمام پیمان‌ها به‌طور کامل فسخ شد و امکان عقد قرارداد جدید وجود ندارد.',
    en: 'Final Duel (2 survivors): all treaties dissolved and locked until victory!',
    ru: 'Финальная дуэль (2 выживших): все пакты расторгнуты и заблокированы!',
    uk: 'Фінальна дуель (2 вцілілих): усі договори розірвано та заблоковано!',
    zh: '最终对决（仅剩2人）：所有条约已废除并锁定！',
    ja: '最終決戦（残り2名）：全条約が破棄され新規契約が停止されました！',
    de: 'Finales Duell (2 Verbleibende): Alle Verträge aufgelöst und gesperrt!',
  },
  'تنها ۲ فرمانده در بازی باقی مانده‌اند؛ تمامی پیمان‌ها فسخ شده و امکان عقد قرارداد جدید وجود ندارد.': {
    fa: 'تنها ۲ فرمانده در بازی باقی مانده‌اند؛ تمامی پیمان‌ها فسخ شده و امکان عقد قرارداد جدید وجود ندارد.',
    en: 'Only 2 commanders remain; all treaties dissolved and locked.',
    ru: 'Осталось 2 командира; все договоры расторгнуты и заблокированы.',
    uk: 'Залишилось 2 командири; усі договори розірвано й заблоковано.',
    zh: '仅剩2名指挥官；所有条约已废除且锁定。',
    ja: '残り2名のため全条約が破棄・ロックされています。',
    de: 'Nur noch 2 Kommandanten; alle Verträge sind aufgelöst und gesperrt.',
  },
  'امکان عقد پیمان با خودتان وجود ندارد.': {
    fa: 'امکان عقد پیمان با خودتان وجود ندارد.',
    en: 'Cannot sign a treaty with yourself.',
    ru: 'Нельзя заключить договор с самим собой.',
    uk: 'Не можна укласти договір із самим собою.',
    zh: '无法与自己签订条约。',
    ja: '自軍とは条約を結べません。',
    de: 'Vertrag mit sich selbst nicht möglich.',
  },
  'قلعه این جناح دیگر در نقشه وجود ندارد.': {
    fa: 'قلعه این جناح دیگر در نقشه وجود ندارد.',
    en: 'This faction no longer has an active castle.',
    ru: 'Замок этой фракции уже уничтожен.',
    uk: 'Замок цієї фракції вже знищено.',
    zh: '该势力已无活跃城堡。',
    ja: 'この勢力の城はすでにありません。',
    de: 'Diese Fraktion hat keine aktive Burg mehr.',
  },
  'منابع (آب، گندم، چوب یا سنگ) برای عقد این پیمان کافی نیست.': {
    fa: 'منابع (آب، گندم، چوب یا سنگ) برای عقد این پیمان کافی نیست.',
    en: 'Insufficient resources (Water, Wheat, Wood, or Stone) for this pact.',
    ru: 'Недостаточно ресурсов (воды, зерна, дерева или камня) для договора.',
    uk: 'Недостатньо ресурсів для цього договору.',
    zh: '资源不足，无法签订此条约。',
    ja: '条約に必要な資源が不足しています。',
    de: 'Nicht genügend Ressourcen für diesen Vertrag.',
  },
  'دلار بازی کافی برای پرداخت غرامت پیمان ندارید.': {
    fa: 'دلار بازی کافی برای پرداخت غرامت پیمان ندارید.',
    en: 'Insufficient Game $ to pay the pact tribute.',
    ru: 'Недостаточно игровых $ для заключения договора.',
    uk: 'Недостатньо ігрових $ для укладення договору.',
    zh: '游戏美元不足，无法支付条约费用。',
    ja: '条約締結のためのゲーム$が不足しています。',
    de: 'Nicht genügend Spiel-$ für den Vertrag.',
  },
  'موجودی این منبع برای فروش کافی نیست.': {
    fa: 'موجودی این منبع برای فروش کافی نیست.',
    en: 'Insufficient resource stock to sell.',
    ru: 'Недостаточно ресурса для продажи.',
    uk: 'Недостатньо ресурсу для продажу.',
    zh: '库存不足，无法出售。',
    ja: '売却する資源の在庫が不足しています。',
    de: 'Nicht genügend Bestand zum Verkaufen.',
  },
  'دلار بازی کافی برای خرید از سیستم ندارید.': {
    fa: 'دلار بازی کافی برای خرید از سیستم ندارید.',
    en: 'Insufficient Game $ to buy from the system market.',
    ru: 'Недостаточно игровых $ для покупки.',
    uk: 'Недостатньо ігрових $ для купівлі.',
    zh: '游戏美元不足，无法购买。',
    ja: '購入するためのゲーム$が不足しています。',
    de: 'Nicht genügend Spiel-$ zum Kaufen.',
  },
  'حد آستانه باید بین ۱ تا ۹۹۹٬۹۹۹ باشد.': {
    fa: 'حد آستانه باید بین ۱ تا ۹۹۹٬۹۹۹ باشد.',
    en: 'Threshold must be between 1 and 999,999.',
    ru: 'Порог должен быть от 1 до 999 999.',
    uk: 'Поріг має бути від 1 до 999 999.',
    zh: '阈值必须在 1 到 999,999 之间。',
    ja: '閾値は 1〜999,999 の範囲で指定してください。',
    de: 'Schwellenwert muss zwischen 1 und 999.999 liegen.',
  },
  'مقدار معامله باید بین ۱ تا ۵۰٬۰۰۰ باشد.': {
    fa: 'مقدار معامله باید بین ۱ تا ۵۰٬۰۰۰ باشد.',
    en: 'Trade quantity must be between 1 and 50,000.',
    ru: 'Объём сделки должен быть от 1 до 50 000.',
    uk: 'Обсяг угоди має бути від 1 до 50 000.',
    zh: '交易数量必须在 1 到 50,000 之间。',
    ja: '取引数量は 1〜50,000 の範囲にしてください。',
    de: 'Handelsmenge muss zwischen 1 und 50.000 liegen.',
  },
  'حداکثر ۱۶ قرارداد خودکار فعال هم‌زمان مجاز است.': {
    fa: 'حداکثر ۱۶ قرارداد خودکار فعال هم‌زمان مجاز است.',
    en: 'Maximum 16 automated contracts allowed simultaneously.',
    ru: 'Максимум 16 одновременных авто-контрактов.',
    uk: 'Максимум 16 одночасних авто-контрактів.',
    zh: '最多同时允许 16 个自动交易合约。',
    ja: '自動取引契約は最大16件までです。',
    de: 'Maximal 16 aktive Verträge gleichzeitig erlaubt.',
  },
};

export function localizeGameMessage(raw: string, lang: LanguageCode): string {
  if (!raw || lang === 'fa') return raw;
  const exact = STATIC_ENGINE_MESSAGES[raw];
  if (exact) return exact[lang] ?? exact.en;

  // Dynamic patterns
  let m: RegExpMatchArray | null = null;

  // 1. Welcome banner
  if ((m = raw.match(/^رندور · اقلیم (.+?) · اقتصاد خود را توسعه دهید/))) {
    const biome = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Randor · ${biome} · Expand your economy and sell resources in the Market for $!`,
      ru: `Randor · ${biome} · Развивайте экономику и продавайте ресурсы на рынке!`,
      uk: `Randor · ${biome} · Розвивайте економіку та продавайте ресурси на ринку!`,
      zh: `Randor · ${biome} · 发展经济并在市场出售资源赚取游戏美元！`,
      ja: `Randor · ${biome} · 経済を発展させ、市場で資源を売ってドルを獲得しましょう！`,
      de: `Randor · ${biome} · Wirtschaft ausbauen und Ressourcen auf dem Markt verkaufen!`,
    };
    return tpl[lang];
  }

  // 2. Building constructed / demolished
  if ((m = raw.match(/^(.+?) ساخته شد\.$/))) {
    const label = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${label} constructed.`,
      ru: `Построено: ${label}.`,
      uk: `Побудовано: ${label}.`,
      zh: `已建成 ${label}。`,
      ja: `${label}を建設しました。`,
      de: `${label} errichtet.`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^(.+?) تخریب شد و بخشی از هزینه بازگشت\.$/))) {
    const label = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${label} demolished with partial refund.`,
      ru: `Снесено: ${label} (частичный возврат).`,
      uk: `Знесено: ${label} (часткове повернення).`,
      zh: `已拆除 ${label} 并返还部分费用。`,
      ja: `${label}を解体し、一部コストを回収しました。`,
      de: `${label} abgerissen (Teilerstattung erhalten).`,
    };
    return tpl[lang];
  }

  // 3. Build / Unit / Flag / Missile USD insufficient
  if ((m = raw.match(/^دلار بازی کافی نیست \(هزینه ساخت: ([^)]+)\)\. از بازار منابع بفروشید!$/))) {
    const cost = m[1];
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Insufficient Game $ (build cost: ${cost}). Sell resources in Market!`,
      ru: `Недостаточно игровых $ (стоимость: ${cost}). Продайте ресурсы на рынке!`,
      uk: `Недостатньо ігрових $ (вартість: ${cost}). Продайте ресурси на ринку!`,
      zh: `游戏美元不足（建造需 ${cost}）。请在市场出售资源！`,
      ja: `ゲーム$が不足しています（建設費: ${cost}）。市場で資源を売却してください！`,
      de: `Nicht genug Spiel-$ (Baukosten: ${cost}). Verkaufe Ressourcen auf dem Markt!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^دلار بازی کافی نیست \(هزینه این نیرو: ([^)]+)\)\. از بازار منابع بفروشید!$/))) {
    const cost = m[1];
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Insufficient Game $ (unit cost: ${cost}). Sell resources in Market!`,
      ru: `Недостаточно игровых $ (цена юнита: ${cost}). Продайте ресурсы на рынке!`,
      uk: `Недостатньо ігрових $ (ціна юніта: ${cost}). Продайте ресурси на ринку!`,
      zh: `游戏美元不足（训练需 ${cost}）。请在市场出售资源！`,
      ja: `ゲーム$が不足しています（訓練費: ${cost}）。市場で資源を売却してください！`,
      de: `Nicht genug Spiel-$ (Kosten: ${cost}). Verkaufe Ressourcen auf dem Markt!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^جمعیت آزاد کافی نیست \(نیاز به (\d+) کارگر/))) {
    const w = m[1];
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Insufficient free population (${w} workers needed; build Houses or Towers).`,
      ru: `Не хватает свободных рабочих (нужно ${w}; постройте Дома или Башни).`,
      uk: `Не вистачає вільних робітників (потрібно ${w}; побудуйте Доми або Вежі).`,
      zh: `空闲人口不足（需要 ${w} 名工人，请建造民居或高塔）。`,
      ja: `空き人口不足（労働者${w}名が必要。住宅・高層塔を建設してください）。`,
      de: `Nicht genug freie Arbeiter (${w} benötigt; Häuser oder Türme bauen).`,
    };
    return tpl[lang];
  }

  // 4. Flag castle resources
  if ((m = raw.match(/^برای ساخت قلعه توسط پرچمدار به ([^،]+)، (\d+) چوب و (\d+) سنگ نیاز دارید\.$/))) {
    const [, usd, w, s] = m;
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Building a castle requires ${usd}, ${w} Wood, and ${s} Stone.`,
      ru: `Для замка нужно ${usd}, ${w} дерева и ${s} камня.`,
      uk: `Для замку потрібно ${usd}, ${w} дерева та ${s} каменю.`,
      zh: `建造城堡需要 ${usd}、${w} 木材和 ${s} 石料。`,
      ja: `城の建設には ${usd}、木材 ${w}、石材 ${s} が必要です。`,
      de: `Burgenbau benötigt ${usd}, ${w} Holz und ${s} Stein.`,
    };
    return tpl[lang];
  }

  // 5. Missiles
  if ((m = raw.match(/^دلار کافی نیست \(هزینه استقرار موشک: ([^)]+)\)\.$/))) {
    const cost = m[1];
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Insufficient Game $ to deploy missile (${cost}).`,
      ru: `Недостаточно $ для развёртывания ракеты (${cost}).`,
      uk: `Недостатньо $ для розгортання ракети (${cost}).`,
      zh: `游戏美元不足，无法部署导弹（需 ${cost}）。`,
      ja: `ミサイル配備の資金が不足しています（${cost}）。`,
      de: `Nicht genug $ für Raketenstationierung (${cost}).`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^(.+?) مستقر شد! اکنون روی هدف کلیک کنید تا شلیک شود\.$/))) {
    const label = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${label} deployed! Click any target to fire.`,
      ru: `${label} развёрнута! Нажмите на цель для запуска.`,
      uk: `${label} розгорнута! Натисніть на ціль для запуску.`,
      zh: `${label}已部署！点击目标即可发射。`,
      ja: `${label}を配備完了！目標をクリックして発射します。`,
      de: `${label} stationiert! Ziel zum Feuern anklicken.`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^هدف خارج از برد ([\d,]+) کیلومتری این موشک است\.$/))) {
    const km = m[1];
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Target is out of this missile's ${km} km range.`,
      ru: `Цель за пределами дальности ${km} км.`,
      uk: `Ціль поза межами дальності ${km} км.`,
      zh: `目标超出该导弹 ${km} 公里射程。`,
      ja: `目標はこのミサイルの射程 ${km} km 外です。`,
      de: `Ziel liegt außerhalb der Reichweite von ${km} km.`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^(.+?) از سکو به سمت هدف شلیک شد!$/))) {
    const label = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${label} launched toward target!`,
      ru: `${label} запущена по цели!`,
      uk: `${label} запущена по цілі!`,
      zh: `${label}已向目标发射！`,
      ja: `${label}が目標へ向けて発射されました！`,
      de: `${label} Richtung Ziel abgefeuert!`,
    };
    return tpl[lang];
  }

  // 6. Unit queued
  if ((m = raw.match(/^(\d+) (.+?) در صف پادگان #(\d+) قرار گرفت\.$/))) {
    const [, cnt, uFa, idx] = m;
    const uLabel = localizeEntityLabel(uFa, lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Queued ${cnt}× ${uLabel} at Barracks #${idx}.`,
      ru: `В очереди казармы #${idx}: ${cnt}× ${uLabel}.`,
      uk: `У черзі казарми #${idx}: ${cnt}× ${uLabel}.`,
      zh: `${cnt} 名${uLabel}已加入 #${idx} 号兵营队列。`,
      ja: `兵舎 #${idx} に ${uLabel} ×${cnt} を訓練予約しました。`,
      de: `${cnt}× ${uLabel} in Kaserne #${idx} eingereiht.`,
    };
    return tpl[lang];
  }

  // 7. Transfer to ally
  if ((m = raw.match(/^(\d+) نیرو فوراً \(۰ ثانیه\) به (.+?) \((.+?)\) منتقل و مستقر شدند\.$/))) {
    const [, cnt, bName, allyName] = m;
    const locB = localizeEntityLabel(bName, lang);
    const locA = localizeEntityLabel(allyName, lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${cnt} units instantly deployed to ${locB} (${locA}).`,
      ru: `${cnt} юнитов мгновенно переброшены в ${locB} (${locA}).`,
      uk: `${cnt} юнітів миттєво перекинуто до ${locB} (${locA}).`,
      zh: `${cnt} 支部队已即时部署至 ${locB}（${locA}）。`,
      ja: `${cnt}部隊を ${locB}（${locA}）へ即時配備しました。`,
      de: `${cnt} Einheiten sofort nach ${locB} (${locA}) verlegt.`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^نیروهای اعزامی به (.+?) تحویل داده شدند\.$/))) {
    const bName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Reinforcements arrived at ${bName}.`,
      ru: `Подкрепление доставлено в ${bName}.`,
      uk: `Підкріплення доставлено до ${bName}.`,
      zh: `援军已抵达 ${bName}。`,
      ja: `増援部隊が ${bName} に到着しました。`,
      de: `Verstärkung bei ${bName} eingetroffen.`,
    };
    return tpl[lang];
  }

  // 8. Diplomacy & Castle destruction
  if ((m = raw.match(/^پیمان صلح (\d+) دقیقه‌ای با (.+?) امضا شد\.$/))) {
    const [, mins, target] = m;
    const tName = localizeEntityLabel(target, lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Signed ${mins}-minute peace treaty with ${tName}.`,
      ru: `Подписан мир на ${mins} мин с ${tName}.`,
      uk: `Підписано мир на ${mins} хв із ${tName}.`,
      zh: `已与 ${tName} 签订 ${mins} 分钟停战协定。`,
      ja: `${tName} と ${mins}分間の停戦条約を締結しました。`,
      de: `${mins}-Minuten-Frieden mit ${tName} geschlossen.`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^پیمان هم‌پیمانی دائمی با (.+?) برقرار شد!$/))) {
    const tName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Permanent alliance formed with ${tName}!`,
      ru: `Создан постоянный союз с ${tName}!`,
      uk: `Укладено постійний союз із ${tName}!`,
      zh: `已与 ${tName} 缔结永久同盟！`,
      ja: `${tName} と恒久同盟を締結しました！`,
      de: `Dauerhaftes Bündnis mit ${tName} geschlossen!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^پیمان با (.+?) فسخ شد و نبرد از سر گرفته شد!$/))) {
    const tName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Treaty with ${tName} broken — war resumed!`,
      ru: `Договор с ${tName} расторгнут — война возобновлена!`,
      uk: `Договір із ${tName} розірвано — війну відновлено!`,
      zh: `与 ${tName} 的条约已废除，重燃战火！`,
      ja: `${tName} との条約を破棄し、戦闘を再開しました！`,
      de: `Vertrag mit ${tName} gekündigt — Kampf wieder aufgenommen!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^مهلت صلح با (.+?) به پایان رسید!$/))) {
    const tName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Peace treaty with ${tName} expired!`,
      ru: `Срок мира с ${tName} истёк!`,
      uk: `Термін миру з ${tName} минув!`,
      zh: `与 ${tName} 的停战期已结束！`,
      ja: `${tName} との停戦期限が終了しました！`,
      de: `Friedensvertrag mit ${tName} abgelaufen!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^قلعه (.+?) با اصابت موشک منهدم شد!$/))) {
    const tName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${tName}'s castle obliterated by missile strike!`,
      ru: `Замок ${tName} уничтожен ракетным ударом!`,
      uk: `Замок ${tName} знищено ракетним ударом!`,
      zh: `${tName} 的城堡已被导弹摧毁！`,
      ja: `${tName} の城がミサイル攻撃で破壊されました！`,
      de: `Burg von ${tName} durch Raketeneinschlag zerstört!`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^قلعه (.+?) منهدم شد و از نقشه محو گردید!$/))) {
    const tName = localizeEntityLabel(m[1], lang);
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `${tName}'s castle fell and vanished from the battlefield!`,
      ru: `Замок ${tName} пал и исчез с карты!`,
      uk: `Замок ${tName} впав і зник із мапи!`,
      zh: `${tName} 的城堡已沦陷并从地图消失！`,
      ja: `${tName} の城が陥落しました！`,
      de: `Burg von ${tName} gefallen und von der Karte getilgt!`,
    };
    return tpl[lang];
  }

  // 9. System & Auto Market trades
  if ((m = raw.match(/^(\d+) واحد منبع به سیستم فروخته شد \(\+\$([^)]+)\)\.$/))) {
    const [, qty, usd] = m;
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Sold ${qty} resource units to System Exchange (+$${usd}).`,
      ru: `Продано ${qty} ед. ресурса (+$${usd}).`,
      uk: `Продано ${qty} од. ресурсу (+$${usd}).`,
      zh: `已向系统卖出 ${qty} 单位资源（+$${usd}）。`,
      ja: `システムへ資源 ${qty} を売却しました（+$${usd}）。`,
      de: `${qty} Einheiten an System verkauft (+$${usd}).`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^(\d+) واحد منبع از سیستم خریداری شد \(-\$([^)]+)\)\.$/))) {
    const [, qty, usd] = m;
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Bought ${qty} resource units from System Exchange (-$${usd}).`,
      ru: `Куплено ${qty} ед. ресурса (-$${usd}).`,
      uk: `Куплено ${qty} од. ресурсу (-$${usd}).`,
      zh: `已从系统购入 ${qty} 单位资源（-$${usd}）。`,
      ja: `システムから資源 ${qty} を購入しました（-$${usd}）。`,
      de: `${qty} Einheiten vom System gekauft (-$${usd}).`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^قرارداد فروش اتوماتیک: (\d+) واحد فروخته شد \(\+\$([^)]+)\)\.$/))) {
    const [, qty, usd] = m;
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Auto-Sell executed: ${qty} units sold (+$${usd}).`,
      ru: `Автопродажа: продано ${qty} ед. (+$${usd}).`,
      uk: `Автопродаж: продано ${qty} од. (+$${usd}).`,
      zh: `自动卖出成交：已售 ${qty} 单位（+$${usd}）。`,
      ja: `自動売却約定：${qty} 売却（+$${usd}）。`,
      de: `Auto-Verkauf: ${qty} Einheiten verkauft (+$${usd}).`,
    };
    return tpl[lang];
  }
  if ((m = raw.match(/^قرارداد خرید اتوماتیک: (\d+) واحد خریداری شد \(-\$([^)]+)\)\.$/))) {
    const [, qty, usd] = m;
    const tpl: Record<LanguageCode, string> = {
      fa: raw,
      en: `Auto-Buy executed: ${qty} units purchased (-$${usd}).`,
      ru: `Автопокупка: куплено ${qty} ед. (-$${usd}).`,
      uk: `Автокупівля: куплено ${qty} од. (-$${usd}).`,
      zh: `自动买入成交：已购 ${qty} 单位（-$${usd}）。`,
      ja: `自動購入約定：${qty} 購入（-$${usd}）。`,
      de: `Auto-Kauf: ${qty} Einheiten gekauft (-$${usd}).`,
    };
    return tpl[lang];
  }

  return raw;
}

export function localizeApiError(raw: string, lang: LanguageCode): string {
  const b = t(lang);
  const code = raw.trim();
  if (code === 'WALLETCONNECT_PROJECT_ID_REQUIRED') return b.walletConnectProjectHint;
  if (
    code === 'TRUST_WALLET_NOT_DETECTED' ||
    code === 'METAMASK_NOT_DETECTED' ||
    code === 'WALLETCONNECT_NOT_AVAILABLE'
  ) {
    return b.walletNotDetectedMsg;
  }
  if (code === 'POL_PRICE_NOT_CONFIGURED') {
    return b.polPriceUnavailableErr;
  }
  if (code === 'SERVER_ADMIN_KEY_REQUIRED' || code === 'DATABASE_NOT_CONFIGURED') {
    const map: Record<LanguageCode, string> = {
      fa: 'تراکنش روی شبکه تایید شد، اما برای ثبت خودکار در سرور باید کلید ادمین پایگاه‌داده روی سرور تنظیم شود.',
      en: 'Transaction verified, but crediting your balance requires the server database admin key to be configured.',
      ru: 'Транзакция подтверждена, но для зачисления требуется настройка серверного ключа базы данных.',
      uk: 'Транзакцію підтверджено, але для зарахування потрібне налаштування серверного ключа бази даних.',
      zh: '交易已确认，但入账需要在服务端配置数据库管理员密钥。',
      ja: '取引は確認されましたが、残高反映にはサーバー側のデータベース管理キー設定が必要です。',
      de: 'Transaktion bestätigt, aber für die Gutschrift muss der Server-Datenbankschlüssel konfiguriert sein.',
    };
    return map[lang];
  }
  if (code === 'WALLET_AUTH_SERVER_KEY_REQUIRED' || code === 'EMAIL_SIGNIN_REQUIRED') {
    const map: Record<LanguageCode, string> = {
      fa: 'برای ساخت حساب مستقیم با کیف پول دیجیتال، کلید دسترسی سرور باید تنظیم شده باشد.',
      en: 'Direct Web3 wallet account creation requires the server database key to be configured.',
      ru: 'Для прямого создания аккаунта по Web3-кошельку требуется настройка серверного ключа.',
      uk: 'Для прямого створення акаунта через Web3-гаманець потрібне налаштування серверного ключа.',
      zh: '直接通过 Web3 钱包创建账号需要在服务端配置访问密钥。',
      ja: 'Web3ウォレットによる直接アカウント作成にはサーバー側のアクセスキー設定が必要です。',
      de: 'Direkte Web3-Kontoerstellung erfordert einen konfigurierten Server-Zugriffsschlüssel.',
    };
    return map[lang];
  }
  if (/TOURNAMENT_REGISTRATION_CLOSED/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'مهلت ثبت‌نام این مسابقه به پایان رسیده است.',
      en: 'Registration for this tournament is closed.',
      ru: 'Регистрация на этот турнир закрыта.',
      uk: 'Реєстрацію на цей турнір закрито.',
      zh: '该赛事的报名时间已结束。',
      ja: 'この大会の登録受付は終了しました。',
      de: 'Die Anmeldung für dieses Turnier ist geschlossen.',
    };
    return map[lang];
  }
  if (/TOURNAMENT_PLAY_WINDOW_CLOSED/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'بازه‌ی زمانی بازی این مسابقه فعال نیست.',
      en: 'This tournament play window is not currently active.',
      ru: 'Игровое окно этого турнира сейчас неактивно.',
      uk: 'Ігрове вікно цього турніру зараз неактивне.',
      zh: '当前不在该赛事的比赛时间窗口内。',
      ja: 'この大会の試合期間は現在アクティブではありません。',
      de: 'Das Spielzeitfenster dieses Turniers ist derzeit nicht aktiv.',
    };
    return map[lang];
  }
  if (/INSUFFICIENT_BALANCE/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'موجودی کیف پول دلاری ($) برای این عملیات کافی نیست.',
      en: 'Insufficient USD Wallet balance for this transaction.',
      ru: 'Недостаточно средств на USD-кошельке.',
      uk: 'Недостатньо коштів на USD-гаманці.',
      zh: '美元钱包余额不足，无法完成交易。',
      ja: 'USD ウォレット残高が不足しています。',
      de: 'Nicht genügend USD-Wallet-Guthaben.',
    };
    return map[lang];
  }
  if (/CANT_BUY_OWN_LISTING/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'امکان خرید آگهی خودتان وجود ندارد.',
      en: 'You cannot buy your own listing.',
      ru: 'Нельзя купить собственный лот.',
      uk: 'Не можна купити власний лот.',
      zh: '无法购买自己上架的物品。',
      ja: '自分の出品アイテムは購入できません。',
      de: 'Eigene Angebote können nicht gekauft werden.',
    };
    return map[lang];
  }
  if (/LISTING_NOT_OPEN/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'این آگهی قبلاً فروخته یا لغو شده است.',
      en: 'This listing is no longer available.',
      ru: 'Этот лот уже продан или отменён.',
      uk: 'Цей лот уже продано або скасовано.',
      zh: '该商品已售出或已下架。',
      ja: 'この出品はすでに終了しています。',
      de: 'Dieses Angebot ist nicht mehr verfügbar.',
    };
    return map[lang];
  }
  if (/TREASURY_WALLET_NOT_CONFIGURED/i.test(code)) {
    return b.treasuryNotConfiguredMsg;
  }
  if (/DONATION_BELOW_MINIMUM_10_POL/i.test(code)) {
    return b.donateMinError;
  }
  if (/ITEM_NOT_BURNABLE|ITEM_LOCKED_UNTIL_AVAILABLE/i.test(code)) {
    const map: Record<LanguageCode, string> = {
      fa: 'این آیتم در حال حاضر قفل است یا برای انتقال به دمو آماده نیست.',
      en: 'This item is currently locked or not ready to burn for Demo Vault.',
      ru: 'Предмет заблокирован или недоступен для переноса в Демо-хранилище.',
      uk: 'Предмет заблоковано або він не готовий до спалення в Демо.',
      zh: '该物品当前已锁定或无法销毁转入试玩仓。',
      ja: 'このアイテムはロック中か、デモ保管庫へ転送できません。',
      de: 'Dieser Gegenstand ist gesperrt oder kann nicht für die Demo verbrannt werden.',
    };
    return map[lang];
  }
  return raw;
}

export function getBiomeLabel(lang: LanguageCode, biome: TerrainBiome): string {
  const map: Record<TerrainBiome, Record<LanguageCode, string>> = {
    meadow: {
      fa: 'دشت سرسبز',
      en: 'Green Meadow',
      ru: 'Зелёный луг',
      uk: 'Зелена долина',
      zh: '翠绿平原',
      ja: '緑の草原',
      de: 'Grüne Wiese',
    },
    steppe: {
      fa: 'فلات طلایی',
      en: 'Golden Steppe',
      ru: 'Золотая степь',
      uk: 'Золотий степ',
      zh: '金色高原',
      ja: '黄金の草原',
      de: 'Goldene Steppe',
    },
    highland: {
      fa: 'کوهستان سنگی',
      en: 'Rocky Highland',
      ru: 'Каменистое нагорье',
      uk: 'Скелясте нагір’я',
      zh: '岩石高地',
      ja: '岩石高地',
      de: 'Felsiges Hochland',
    },
    riverlands: {
      fa: 'دره پرآب',
      en: 'River Valley',
      ru: 'Речная долина',
      uk: 'Річкова долина',
      zh: '丰饶河谷',
      ja: '川の渓谷',
      de: 'Flusstal',
    },
  };
  return map[biome]?.[lang] ?? map[biome]?.fa ?? biome;
}

export function getResourceLabel(lang: LanguageCode, kind: ResourceNodeKind): string {
  const bundle = t(lang);
  return bundle[kind];
}

export function getDifficultyLabel(lang: LanguageCode, diff: DifficultyLevel): string {
  const bundle = t(lang);
  if (diff === 'normal') return bundle.diffNormal;
  if (diff === 'brutal') return bundle.diffBrutal;
  return bundle.diffHard;
}
