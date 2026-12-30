export type IntlNewsThemeId =
  | 'thunder_cyan'
  | 'warroom_red'
  | 'press_white'
  | 'army_field'
  | 'cyber_amber'
  | 'navy_gold';

export type IntlNewsDensity = 'compact_large' | 'full_detail';

export interface IntlNewsThemeSpec {
  id: IntlNewsThemeId;
  label: string;
  shortLabel: string;
  tagline: string;
  exportBg: string;
  canvasBackground: string;
  gridColor: string;
  headerTitleColor: string;
  headerAccentBar: string;
  headerRuleColor: string;
  headerStyle: 'single_bar' | 'double_slash' | 'editorial_bar';
  dateTabBg: string;
  dateTabBorder: string;
  dateTabColor: string;
  panelBg: string;
  panelBorder: string;
  panelRadius: number;
  badgeBg: string;
  badgeColor: string;
  badgeSkewed: boolean;
  bulletColor: string;
  bulletShape: 'circle' | 'square' | 'diamond';
  headlineColor: string;
  bodyColor: string;
  dividerColor: string;
  tableHeaderBg: string;
  tableHeaderColor: string;
  tableBg: string;
  tableTextColor: string;
  tableAlertColor: string;
  judgmentBg: string;
  judgmentBorder: string;
  judgmentTagBg: string;
  judgmentTagColor: string;
  judgmentTextColor: string;
  sourceColor: string;
  footerRibbonBg: string;
  footerRibbonBorder: string;
  footerRibbonAccent: string;
  footerRibbonColor: string;
  promptBrief: string;
}

export const INTL_NEWS_THEMES: ReadonlyArray<IntlNewsThemeSpec> = [
  {
    id: 'thunder_cyan',
    label: '電光戰情藍（對標範例）',
    shortLabel: '電光戰情藍',
    tagline: '深海藍底＋電光青圓角框＋超大黃標白字，手機一眼看清',
    exportBg: '#041024',
    canvasBackground: 'linear-gradient(180deg, #041024 0%, #071936 52%, #030C1C 100%)',
    gridColor: 'rgba(24, 197, 255, 0.04)',
    headerTitleColor: '#FFFFFF',
    headerAccentBar: '#18C5FF',
    headerRuleColor: '#18C5FF',
    headerStyle: 'single_bar',
    dateTabBg: '#071B38',
    dateTabBorder: '#18C5FF',
    dateTabColor: '#FFFFFF',
    panelBg: 'rgba(5, 22, 49, 0.88)',
    panelBorder: '#18C5FF',
    panelRadius: 24,
    badgeBg: '#FFE600',
    badgeColor: '#041024',
    badgeSkewed: true,
    bulletColor: '#18C5FF',
    bulletShape: 'circle',
    headlineColor: '#FFE600',
    bodyColor: '#FFFFFF',
    dividerColor: 'rgba(24, 197, 255, 0.45)',
    tableHeaderBg: 'rgba(24, 197, 255, 0.22)',
    tableHeaderColor: '#FFE600',
    tableBg: 'rgba(3, 14, 32, 0.92)',
    tableTextColor: '#FFFFFF',
    tableAlertColor: '#FF5A67',
    judgmentBg: 'rgba(255, 230, 0, 0.12)',
    judgmentBorder: '#FFE600',
    judgmentTagBg: '#FFE600',
    judgmentTagColor: '#041024',
    judgmentTextColor: '#FFFFFF',
    sourceColor: '#CBD5E1',
    footerRibbonBg: '#071B38',
    footerRibbonBorder: '#18C5FF',
    footerRibbonAccent: '#18C5FF',
    footerRibbonColor: '#FFFFFF',
    promptBrief:
      '深海藍黑底（#041024）搭配高亮度電光青（#18C5FF）粗線圓角分區外框與青色實心大圓點；每個分區左上角採亮黃色（#FFE600）斜切膠囊標籤配深藍特粗黑體字；每則新聞使用超大亮黃色粗體標題（42px以上）搭配純白粗體內文（33px以上）與青色細分隔線；右上角斜切民國日期框，右下角青藍斜槓落款緞帶，極致高對比、手機不需放大即可瞬間掃讀。'
  },
  {
    id: 'warroom_red',
    label: '警戒紅雙斜（戰情簡報）',
    shortLabel: '警戒紅雙斜',
    tagline: '黑曜戰情底＋雙紅斜槓＋亮金大標，張力十足',
    exportBg: '#0A0D16',
    canvasBackground: 'linear-gradient(180deg, #0A0D16 0%, #121827 55%, #070A12 100%)',
    gridColor: 'rgba(255, 255, 255, 0.03)',
    headerTitleColor: '#FFFFFF',
    headerAccentBar: '#E11D48',
    headerRuleColor: '#E11D48',
    headerStyle: 'double_slash',
    dateTabBg: '#1A0B12',
    dateTabBorder: '#E11D48',
    dateTabColor: '#FFE4E6',
    panelBg: 'rgba(17, 24, 39, 0.9)',
    panelBorder: '#E11D48',
    panelRadius: 12,
    badgeBg: '#E11D48',
    badgeColor: '#FFFFFF',
    badgeSkewed: true,
    bulletColor: '#FACC15',
    bulletShape: 'square',
    headlineColor: '#FACC15',
    bodyColor: '#F8FAFC',
    dividerColor: 'rgba(225, 29, 72, 0.42)',
    tableHeaderBg: 'rgba(225, 29, 72, 0.25)',
    tableHeaderColor: '#FACC15',
    tableBg: 'rgba(10, 14, 24, 0.94)',
    tableTextColor: '#F8FAFC',
    tableAlertColor: '#FB7185',
    judgmentBg: 'rgba(225, 29, 72, 0.2)',
    judgmentBorder: '#E11D48',
    judgmentTagBg: '#E11D48',
    judgmentTagColor: '#FFFFFF',
    judgmentTextColor: '#FACC15',
    sourceColor: '#94A3B8',
    footerRibbonBg: '#190A10',
    footerRibbonBorder: '#E11D48',
    footerRibbonAccent: '#E11D48',
    footerRibbonColor: '#FFFFFF',
    promptBrief:
      '黑曜深灰底（#0A0D16）配極淡戰術網格，頁首左側雙條警示紅斜槓（// #E11D48）與超大白字標題；四個分區採警示紅斜切標籤＋硬朗銳角紅框卡片；新聞標題採高亮度金黃粗體（#FACC15）配亮黃實心方塊，內文採純白粗體，底部紅框強化重點，呈現剛烈鮮明的戰情室簡報氣勢。'
  },
  {
    id: 'press_white',
    label: '白底軍情公報（日間清晰）',
    shortLabel: '白底軍情公報',
    tagline: '純白紙媒質感＋墨藍超大字＋磚紅章節旗，列印／戶外首選',
    exportBg: '#F8F9FB',
    canvasBackground: 'linear-gradient(180deg, #FFFFFF 0%, #F4F6FA 100%)',
    gridColor: 'rgba(15, 35, 66, 0.03)',
    headerTitleColor: '#0A1E3D',
    headerAccentBar: '#C81E2B',
    headerRuleColor: '#0A1E3D',
    headerStyle: 'editorial_bar',
    dateTabBg: '#0A1E3D',
    dateTabBorder: '#0A1E3D',
    dateTabColor: '#FFFFFF',
    panelBg: '#FFFFFF',
    panelBorder: '#1E3A63',
    panelRadius: 14,
    badgeBg: '#C81E2B',
    badgeColor: '#FFFFFF',
    badgeSkewed: false,
    bulletColor: '#C81E2B',
    bulletShape: 'circle',
    headlineColor: '#0A1E3D',
    bodyColor: '#1E293B',
    dividerColor: 'rgba(30, 58, 99, 0.22)',
    tableHeaderBg: '#0A1E3D',
    tableHeaderColor: '#FFFFFF',
    tableBg: '#F8FAFC',
    tableTextColor: '#0F172A',
    tableAlertColor: '#C81E2B',
    judgmentBg: '#FEF2F2',
    judgmentBorder: '#C81E2B',
    judgmentTagBg: '#C81E2B',
    judgmentTagColor: '#FFFFFF',
    judgmentTextColor: '#7F1D1D',
    sourceColor: '#475569',
    footerRibbonBg: '#0A1E3D',
    footerRibbonBorder: '#0A1E3D',
    footerRibbonAccent: '#C81E2B',
    footerRibbonColor: '#FFFFFF',
    promptBrief:
      '純白微灰公報紙質感底色（#FFFFFF～#F4F6FA），深墨藍（#0A1E3D）特粗主標題配磚紅（#C81E2B）粗豎線與章節標籤；白色圓角框線搭配磚紅實心圓點、墨藍特大標題與深鐵灰清晰內文，零黑底高明度，像權威軍事雜誌與正式公報，白天戶外與列印閱讀極為清爽不反光。'
  },
  {
    id: 'army_field',
    label: '陸軍野戰綠（部隊識別）',
    shortLabel: '陸軍野戰綠',
    tagline: '深橄欖軍綠＋沙金粗體＋硬朗軍規雙線框，部隊專屬質感',
    exportBg: '#121B14',
    canvasBackground: 'linear-gradient(180deg, #131E16 0%, #1B2A1F 54%, #0E1610 100%)',
    gridColor: 'rgba(245, 196, 81, 0.04)',
    headerTitleColor: '#F7F4EA',
    headerAccentBar: '#F5C451',
    headerRuleColor: '#789A60',
    headerStyle: 'single_bar',
    dateTabBg: '#1D2E20',
    dateTabBorder: '#F5C451',
    dateTabColor: '#F5C451',
    panelBg: 'rgba(22, 35, 25, 0.92)',
    panelBorder: '#789A60',
    panelRadius: 14,
    badgeBg: '#F5C451',
    badgeColor: '#121B14',
    badgeSkewed: true,
    bulletColor: '#86B069',
    bulletShape: 'square',
    headlineColor: '#F5C451',
    bodyColor: '#F5F2E8',
    dividerColor: 'rgba(134, 176, 105, 0.36)',
    tableHeaderBg: 'rgba(120, 154, 96, 0.28)',
    tableHeaderColor: '#F5C451',
    tableBg: 'rgba(15, 24, 17, 0.94)',
    tableTextColor: '#F5F2E8',
    tableAlertColor: '#F87171',
    judgmentBg: 'rgba(245, 196, 81, 0.14)',
    judgmentBorder: '#F5C451',
    judgmentTagBg: '#F5C451',
    judgmentTagColor: '#121B14',
    judgmentTextColor: '#F7F4EA',
    sourceColor: '#B8C4B4',
    footerRibbonBg: '#1D2E20',
    footerRibbonBorder: '#F5C451',
    footerRibbonAccent: '#F5C451',
    footerRibbonColor: '#F7F4EA',
    promptBrief:
      '深橄欖軍綠底（#131E16～#1B2A1F）搭配陸軍迷彩紀律語彙、軍綠粗邊框（#789A60）與沙金色（#F5C451）斜切分區標牌；新聞標題採特粗沙金色、內文採暖米白（#F5F2E8），硬朗剛毅的野戰作戰室簡報風格，極具陸軍部隊識別度。'
  },
  {
    id: 'cyber_amber',
    label: '夜視儀表金（HUD 科技）',
    shortLabel: '夜視儀表金',
    tagline: '極黑雷達底＋戰術琥珀金框＋冰藍圓點，夜間極致醒目',
    exportBg: '#060A12',
    canvasBackground: 'linear-gradient(180deg, #060A12 0%, #0D1526 52%, #05080F 100%)',
    gridColor: 'rgba(255, 176, 0, 0.04)',
    headerTitleColor: '#FFFFFF',
    headerAccentBar: '#FFB000',
    headerRuleColor: '#FFB000',
    headerStyle: 'double_slash',
    dateTabBg: '#1A1405',
    dateTabBorder: '#FFB000',
    dateTabColor: '#FFB000',
    panelBg: 'rgba(11, 18, 32, 0.92)',
    panelBorder: '#FFB000',
    panelRadius: 18,
    badgeBg: '#FFB000',
    badgeColor: '#060A12',
    badgeSkewed: true,
    bulletColor: '#38BDF8',
    bulletShape: 'circle',
    headlineColor: '#FFD166',
    bodyColor: '#F8FAFC',
    dividerColor: 'rgba(56, 189, 248, 0.35)',
    tableHeaderBg: 'rgba(255, 176, 0, 0.2)',
    tableHeaderColor: '#FFB000',
    tableBg: 'rgba(6, 10, 18, 0.95)',
    tableTextColor: '#FFFFFF',
    tableAlertColor: '#FB7185',
    judgmentBg: 'rgba(56, 189, 248, 0.14)',
    judgmentBorder: '#38BDF8',
    judgmentTagBg: '#38BDF8',
    judgmentTagColor: '#060A12',
    judgmentTextColor: '#FFFFFF',
    sourceColor: '#94A3B8',
    footerRibbonBg: '#181205',
    footerRibbonBorder: '#FFB000',
    footerRibbonAccent: '#FFB000',
    footerRibbonColor: '#FFD166',
    promptBrief:
      '極深午夜黑藍底（#060A12）配雷達網格，以高亮度戰術琥珀金（#FFB000）做為雙斜線頁首、圓角外框與章節標籤，搭配冰青藍（#38BDF8）實心圓點與分隔線、純白大字內文，呈現戰鬥機 HUD 抬頭顯示器般的高科技戰情張力。'
  },
  {
    id: 'navy_gold',
    label: '海軍統帥金（深藍金邊）',
    shortLabel: '海軍統帥金',
    tagline: '深藍統帥底＋香檳金屬金框＋象牙白字，權威高階簡報',
    exportBg: '#071834',
    canvasBackground: 'linear-gradient(180deg, #071834 0%, #0D2752 50%, #06132B 100%)',
    gridColor: 'rgba(234, 179, 8, 0.04)',
    headerTitleColor: '#FFFDF5',
    headerAccentBar: '#EAB308',
    headerRuleColor: '#EAB308',
    headerStyle: 'editorial_bar',
    dateTabBg: '#0D2349',
    dateTabBorder: '#EAB308',
    dateTabColor: '#FDE047',
    panelBg: 'rgba(9, 30, 66, 0.88)',
    panelBorder: '#D4A017',
    panelRadius: 16,
    badgeBg: '#EAB308',
    badgeColor: '#071834',
    badgeSkewed: false,
    bulletColor: '#FDE047',
    bulletShape: 'diamond',
    headlineColor: '#FDE047',
    bodyColor: '#FFFDF5',
    dividerColor: 'rgba(234, 179, 8, 0.36)',
    tableHeaderBg: 'rgba(234, 179, 8, 0.22)',
    tableHeaderColor: '#FDE047',
    tableBg: 'rgba(6, 19, 43, 0.92)',
    tableTextColor: '#FFFDF5',
    tableAlertColor: '#FCA5A5',
    judgmentBg: 'rgba(234, 179, 8, 0.16)',
    judgmentBorder: '#EAB308',
    judgmentTagBg: '#EAB308',
    judgmentTagColor: '#071834',
    judgmentTextColor: '#FFFDF5',
    sourceColor: '#CBD5E1',
    footerRibbonBg: '#0D2349',
    footerRibbonBorder: '#EAB308',
    footerRibbonAccent: '#EAB308',
    footerRibbonColor: '#FFFDF5',
    promptBrief:
      '深邃皇家海軍藍底（#071834～#0D2752）配香檳金屬金（#EAB308）粗邊框、金色菱形項目符號與金色直切章節牌；新聞標題採特粗亮金色、內文採象牙白（#FFFDF5），大方穩重、具高階指揮部戰情簡報的權威感。'
  }
];

export function getIntlNewsTheme(id?: string): IntlNewsThemeSpec {
  return INTL_NEWS_THEMES.find((t) => t.id === id) || INTL_NEWS_THEMES[0];
}
