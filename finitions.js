// De quoi est faite une carte : quel relief, quel reflet, et où. Sert au simulateur comme aux titres de vente.
// Relief des alternatives et des full arts : tcym.co.uk, mydextcg.com et yaykey.com. Motif des reverses, série par série : la page Holofoil de Bulbapedia et folio.fyi, puis de vraies photos, une époque après l'autre (relevés le 2 janvier 2027).

/** Les alternatives d'avant 2023. Leur rareté est celle des autres cartes entièrement illustrées : elles ont été reconnues à l'œil. */
export const ALT = {
  'sm3.5': [78], sm9: [161, 165, 170], sm10: [192, 197, 199, 201, 205], sm11: [215, 218, 221, 226], sm12: [215, 221, 224, 226],
  swsh5: [146, 151, 153, 155, 168, 170], swsh6: [164, 166, 168, 170, 172, 174, 177, 179, 183, 185, 201, 203, 205],
  swsh7: [167, 175, 180, 182, 184, 186, 189, 192, 194, 196, 198, 205, 209, 212, 215, 218, 220],
  swsh8: [245, 251, 252, 255, 257, 266, 269, 270, 271], swsh9: [154, 156, 162, 166], swsh10: [161, 163, 167, 172, 175, 177],
  'swsh10.5': [72, 74], swsh11: [177, 180, 184, 186], swsh12: [177, 181, 184, 186],
};
/** Ultra Rare entièrement illustrée, rangée après les cartes ordinaires de sa série. */
export const pleineIllustration = (c) => c.rarity === 'Ultra Rare' && (/^(sv|me|30th)/.test(c.setId) || (/^(bw|xy|sm|swsh)\d/.test(c.setId) && Number(c.number) >= c.official * (/^(bw|xy)/.test(c.setId) ? .9 : .8)));

// --- Le type de chaque carte ----------------------------------------------------
// G plante, R feu, W eau, L électrique, P psy, F combat, D obscurité, M métal, Y fée, N dragon, C incolore ; « - » : un dresseur ou une énergie. « 3G » : trois de suite, à partir du numéro 1. Relevé sur TCGdex.
const TYPES = {
  '30th':'8G7R7W40L19P5F14D8M4N13C3-GR2W3L2PF2D2MN3CRW2L3PDMN2P', 'bw1':'14G12R13W8L10P8F8D3M15C21-R2L', 'bw10':'11G2R17W3L13P8F2D5M9N7C18-2GM2N-2GP', 'bw2':'17G4R10W4L13P15F6D8M12C7-LC', 'bw3':'13G8R13W8L18P14F5D5M5C7-GRFM-C',
  'bw4':'9G13R16W13L11P6F6D3M8C8-GRWLPCRP2D', 'bw5':'11G11R14W11L5P7F14D6M11C12-RWLFDCPF', 'bw6':'17G5R15W8L14P12F6D6M15N14C6-RPFM2NGPDN', 'bw7':'17G11R21W8L20P12F4D4M6N23C14-GWPF2N3-PFN', 'bw8':'13G10R18W10L19P11F5D7M3N20C14-RWMC-RW',
  'bw9':'11G6R14W8L18P6F15D2M6N12C10-RLP2NC2-W2PN', 'cel25':'2R2W6L6P2FD2MC2-P', 'col1':'CPMPMFWFRDPWGFW2RLW2CDLCWCG2PCMPCGRFCPCGWFLRLRPCRFPWGCRC2FDPWRLMPFCG2WCGCWR10-DMGRW-PFDM', 'dc1':'2R4W5P4F6DC', 'det1':'3G3R3WL2PF2Y3C',
  'dp1':'MPLWRFLMWPWFG2DCGWGCGC2PGWPGFC2F2CL2CMGD2P3G2PLGPFLFMWRDWR2FWGC4P2CFW2CGR2CGPLPCWCFMWF2PFWRF2GLPDCD2G15-WRG', 'dp2':'MPCPCMGWCDWRGPLRDP2GM2PG2WGLW2PRFCF2PC2WGPF2W4CPFCMRGPWGFRFWMG3PCPCMWCMWCGPRCLGWFCGFRWDPG2LWFWLCWGW2GCWRP12-LFR',
  'dp3':'LW2R2FPWFRGCWCPLGCWGDRPF2LCWFPRLGPCLDGPWGFMPGRWFCLGCPWC2PCGWCGDCGC6PGFWC4GDRCWFPLPRGCWRLD2PFC2WP2C3W2GPCWCGFGLW12-PD', 'dp4':'RP2DLCLGWG2C2GFMCDP2W2CM2WF2PWPCPDR3WCGFW2CRWGW2CWPMWC2PWCFW2GW2PWCRCGCGPWFW2FWCWRCFCGCRGP2GCWC6-PDMW',
  'dp5':'WPDMWFGWPR2W2LCPWPRWFRLGL2WLMGPDPW2CG2CLRGLWLGCFP2CPCGC2RPG2P2CLC2FCWL3W2CD2G18-CWGC', 'dp6':'PCWPFRWLWMPWF2CPGFP2GWC3PCMF2MWCP2WCFMGR2P2GFRC2WRC2PFPRWLGFLF2MDGC3WP2CW7P2MGCWLWFC2P2FG2P3FWD2GCPGFRGPG2WDFLCDP2WCWF2G11-PFM2PFP',
  'dp7':'PMFWMLPLCGFWPGD3PW2FRPCGDCMGDGW3P2LCGPFMLCL2FDGCM3CP2G3PWP2FWMLPFLRPGWCDF2G2L14-PRFLC3R', 'dv1':'17N3-N',
  'ecard1':'PLGWGRCWCFCWPFWFRG2PRLCWLRMRD3GPLG2WG2RCWCFC2WPFWFR2G2PRLCWLRM2RD5GCRWC2LGFPFGWPFRGCWFRWP3G2R2GCWF2RFCGPFWGDGW2FWLWCGCLWRWCWC2WC2WR5-DM14-DMFRG-PW',
  'ecard2':'LRGWGCF2LRPGPRDPGP2WLMGFRWGCFWRMWPMF2WC2D2GLGCLCG-RMWFGFG2WGPGFLGWCGCWLFC-CGPWGR2FG2WRDCFCLFLC-2GFGFGR-2WGCWCD2GWCLRW24-DM4-3C', 'ex1':'MG2RCGPFLDGC2WRG2FWG3WGMG2RCL2GF2P2MCL2WDG4CW2MW2LGW3F2WRF3D3PG3C2R2GWGC13-DM-CLFWRPGDGFWPR',
  'ex10':'L2GWRMRLGWFCWPFGRCW2C2L3FRWPDWCFCGC2WCLR2C2R2GCP2GLCRCLFGCRFLPGFG2WCFWPRC2GCWF21-CPWRCGW2MR2DRLWDG', 'ex11':'2GLPRP3LFLRLRWRD2WCLMPDCWF3WRCG2CGRPLW2LGR2GP2LC4RMG2RLFRFLW2LPMCMLGRLFWCRDCP4WC2G19-RLWFWMW',
  'ex12':'CMGCP2FWFPGDGWDP2WLPRLWGFCRPFGCLCFPFCMFPDGWGWCGMGLWPFGRGFRLWGCPC2WFLWGP11-RFPGCP2WF2M', 'ex13':'F2DMCLG2L2RWPLMWPDW2RWMLFRWFMWDGRC2RMPR2FPLCMLGDLRLRFGFP2MP2F2WLFRLDMRDRWPFM2LMDLGRG14-WPDRPL6-P',
  'ex14':'PFRLFRWLMDG2CW2FPL2PCRCWFLFGRLR4GMWFDPC2WM3GRLFPLC2WF2WRGCP2W2RGPCW18-MF2CFPWPDWPG', 'ex15':'CLRFRDMPFGWPRFCLRMPLGFMPDFLGFCFPRMDPFWPRWPWFPGRFR2FLMCDMDFLPRCFRWRL3PG18-WGPRFRWLWLDW',
  'ex16':'MCFP2RGCP2FLCP2LMDRWLPGPCFD2RWPM2FMDWD3CMCPMGDRLPFGFLFWLDPGP2C2WCRFRP21-DPCMCDMWRLW', 'ex2':'F2GPRLWPMD2GFCRPWCWLFGMDWP2FGWCFGC2LCGWPM2GC2WD2GWRCG2PM2GRC2PCGR3WPWFLWPF3G3CF2WC8-CMPWLRW',
  'ex3':'DCWCFP2LGCGRW2CPLG2CM2C2RCLM2FG2WDLWFG2W2CPW3CW2C4W2FGWDW4LW3G2RGR2P2CR2F2G7-LCFW2CRGC3R', 'ex4':'G2WL2WFPFRFRLWDWGWRFDFCG2W3LDWPF2RFDFGF2CLWP3WL2W2L2D2W4F3R2D2F20-RGRLGWFDP',
  'ex5':'2P2GLCGP2FPWGDWGP2WGMR3WRG2MCFWCW2GCLCW2FPMDFWCPGWPFPG2LWRCWGCFPFLGLFGP3WGWCWLRCG9-FWMRWFMGCF', 'ex6':'2GWCPC3FCWLRP2CGRCWCF2CPWLF2GR3P2GCF3GFG2CW2CGWGC4G2RC2FCPRC2WLC3GCLWRC2WPC2WGLG17-WRCLPW2PGRWRL',
  'ex8':'CGFRFDPWMWPDGPC3PWRWCDWGMGFPFGP3WFRLGPLFGLCGPW2CGCFWPDWP2LWG2WFPGRFD2GC2RPWG2CW2G12-G3PFL2CD3CD', 'ex9':'RPCPFWLWCGWPWFWLFWFGCGRFRCLG2PFGP2CWLRLGCGFGCP2L2WGFW2FW2R2LPFGW2P2CRGLR2C15-CGR2PFWLWFM6-C', 'g1':'10G6R9W4L8P12F3Y6C24-Y',
  'hgss1':'RWCWFGRCWLG2PL2GCPCW2CPW2GCLFPGRFPGC3WFCLGCWGCGRWG2W2PCGCGCR2PCRCGC2PGWLWCGFLFCWCGWGWRW16-LCFWG3R2WGRW-PFDMW', 'hgss2':'PRW2P2WGFGPGWPC2WLFRWFGMRDCGCP2GPLRLW2FWCWCPW2GLW2FRF2P2F2WFGCW2C2GRGP13-PWLMDC2R2W2R',
  'hgss3':'GPMFDRM2CDCPMF2DGMPLM3GDRGL2MPGLCDGDWCPW2MGCP2CFP2F2DFMP2DGL2GCGWR2DC8-DMPDLMPD2W2P', 'hgss4':'MCPDWFCRFP2GCPMG2CF2LWPG2FRPCDWC2LPCMCWF2RLF2PCWCWPW2GCMGMD2FCP2GCFL2PCRCW3PC2W2GLG6-DGLPFLPG2P2W',
  'me01':'18G13R13W9L14P17F8D7M2N11C20-5G2R3WL2P2F2DM4CGRWLPFDMNC12-GPFDNC4-PF', 'me02':'10G10R8W6L13P6F16D6M9C10-2G2WLPF2DM3CG2RLPDMC9-RLDC-R', 'me02.5':'19G19R16W19L26P23F21D6M11N19C38-4G4R3W3L7P4F3DM2N2CGFC11-WLPF2DNGR2W4L3PF5DMN3-RN',
  'me03':'12G5R8W4L7P11F7D5M8C21-2GRWL2PFDMCGRWPFDMC10-WPFC2-F', 'me04':'7G8R11W4L12P6F10D6M4N5C13-G2WLPFDMN2CGRW2PMNC10-WPNC2-W', 'me05':'6G6R10W6L13P6F12D6M6C13-GR2WL2PDM2CGWLPF2DM10-LP2D2-D',
  'me06':'17G7R5W13L6P6F17D5N12C15-2G2R2LPF2D4CGRWLPDC7-WGRGLPC2-C', 'mep':'GWPF2P2WPFNFGRPFD2P2D3RCPD-2RNPFGRWGRWGRWGRWGRWGRWGRWGRWGRWGRWG2FMFG2FPDRLDND2RWL2PMPFDLDN2-GFRWLWPDRL2PCLPLDGRPNP2W',
  'pl1':'LWRC3M3PLWF2GCDCPMGCMFPW2P2WRGCGWRW2GPM3GRFPLGRPGMDPRP2WFPMGCWC2GCRGFCLPCDGWCGLPFWDWCPWFPCPCW2C2RGRG18-MDPW2GLFG', 'pl2':'RMDWCWMFLPFGDMGPDPRPW2FGFLWPFPLFCWGWGPLPWFRMGFRGDWMGC2FCMDCRMFRFDGCP2C4PD2WG2WC2WF2GP11-DM2-PWCPFRLPC3L',
  'pl3':'DRPLCRM2CFCW2GRWG3R2PDWCPWCDCFPMPWRPGFPDFWGPCWLCRCFGCGCPW2CFG2CRLWGMWLDGRG2LC2FGLMP2CWGPMCWG2CGRPGWPCPWFCWRGWLFPCPWGLGLWFGFWLGPC2GCP7-D2RL3CWRL',
  'pl4':'RWRFLGMCPGFLFMG2PW2FCL2WLCLRC2GD2MRPF2G3P2LW2RCGFMCGMC3GRGF2LPFP3FWLRCLW4G2W12-3CPCG', 'sm1':'20G7R21W5L13P9F10D4M4Y3N17C24-GW2PDM2C4-GW2PDM2C', 'sm10':'19G13R21W7L21P25F13D10M13Y21C27-3GRL2P2F3DM3Y2C6-2GRWLPF2DM2Y2C',
  'sm11':'20G14R19W17L32P22F16D2M3Y15N25C28-2GR3W2L2PF2DM3N6-GR2WL2PFDM3N', 'sm115':'6G4R8W6L8P5F6Y7C15-C2-C', 'sm12':'21G16R28W9L30P23F9D6M13Y9N20C25-2G2R2W2PFD5N3C9-R3W2L3PFMC2G2RW2PFD3N2C',
  'sm2':'9G9R21W8L14P16F5D5M6Y7N15C15-R2W2L2PFMYNC3-G2R3W2L2PFMYNC', 'sm3':'17G9R13W8L16P17F10D8Y2N11C17-2G2RWP3F2DYN6-2G2RWP3F2DYN8-Y', 'sm3.5':'9G8R10W8L10PF9DNC13-RP-RLPDP', 'sm4':'11G3R15W6L14P8F6D7M3Y4N13C10-WLPFDMNC3-WLPFDMNC',
  'sm5':'17G10R15W8L13P7F7D14M3Y7N16C21-2GWLP2M2N9-2GWLP2M2N6-PM', 'sm6':'11G8R14W6L17P21F3D2M8Y5N6C17-2WP2FDMYN4-2WP2FDMYN', 'sm7':'22G8R16W9L15P13F5D14M7N13C29-GRWL2P2MN8-GRWL2P2MN', 'sm7.5':'14R17WFD21N3C7-RW2N2-R3N3-N',
  'sm8':'37G15R18W16L22P9F4D10M20Y15C28-3G2RWLPDM2YC7-3G2RWLPDM2YC', 'sm9':'10G11R11W20L18P12F15D13M2Y7N13C26-G2W2L2P2DM2NC10-GW2LP2DMNC', 'sv01':'29G12R21W19L25P19F13D5M22C33-4GR4W2L5P3F3D2CGRW2L2P2FDMC8-GLP2FM4-LF2-LF',
  'sv02':'27G13R21W21L23P22F20D4M2N17C23-5G4R8WL6P3F3DM5C3G2R2WL3P3FDMNC8-2G2R2WPFC6-GR2WF2-GW', 'sv03':'25G19R18W17L23P22F16D16M5N24C12-GRWLPFD2M3CRLPF2DMC4-RDMC2-D-R',
  'sv03.5':'3G3R3W6G7C2D2L2F6D2P2R2C2D7G2F2C2W2F2R3W3P3F3G2W3F2R2P2L3C2W2D2W3PF2P2W2L2G4FC2D2FCGC6WPGWLRGC3W2CWLRC2W2F2CWLR3N2P14-2G2R2WGLD2WFGPWNGRWDRCPFCWLP4-GRWPL2-P-P',
  'sv04':'18G11R28W13L19P20F15D15M2N17C24-3G2R5W4L2P5F4D3M6CGR3W2L2P3FD2MN2C10-2W2LPFDMN6-WPD', 'sv04.5':'6G9R2W5L22P9F10D4M3N5C16-17G7R15W16L22P11F11D3M2N16C3G3PFDN3C2WL5-2PD5-GRWL2F',
  'sv05':'25G13R12W12L19P18F10D9M5N16C23-4GRWL3P3F2D2M5C2G2RWLPF2DMN6-GRWPFN4-GRWPFN', 'sv06':'25G15R24W13L19P16F6D7M6N10C26-4G2R3W2L2P3FM2N2C2G2R2W2LP2FN2C7-2GRW2FC4-GC', 'sv06.5':'6G3R5WL7P4F13D4M4N6C11-GRW6PFDMN2CWL4D4-4D-D2-DM',
  'sv07':'18G11R16W11L15P19F7D13MN17C14-3G2R2W2LPFDMGRWLPFM4-GLPC2-C', 'sv08':'15G23R18W13L28P19F5D11M10N19C30-3G3R4WL2P3F2M2N3CGR2WL2PFDM2N2C7-GWLPDMN4-LN', 'sv08.5':'12G5R10W5L14P12F7D5M3N19C51-2G3R4W2L4P2F3DM2N3C6-2GWLC',
  'sv09':'19G12R12W12L20P15F11D10M5N25C18-G2WLP2FN3CRLPFDMNC3-RLPDMNLD', 'sv10':'26G18R23W11L11P22F28D7M14C22-6G4R3W2LP2DM4C2G2R2WLP2F3DC8-G2RPF3D3-RPFD', 'sv10.5b':'11G5R12W6L10P9F6D8M3N8C8-10G4R11W4L8P8F6D7M3N8CGWLPFM2-GWLPFM-RL',
  'sv10.5w':'10G10R10W5L10P9F13D3MN7C8-9G9R9W5L8P9F12D3MN5CGRWPDC2-GRWPDC-2R',
  'svp':'GRWPWLFMGPRWLF2LFCWPDCGRPM2LFWPFGR2W2PMLDPCR-GRWLPC2PWCDRWPMGP2WPWD3PDFMDP3G3R3W-DGLWM2NWLPCPL2CL-DMR4L4D-GRWNLFMCG-R2WGDM2WGWPCWC2PCRLRNPFLD-RWLP2W3LCRPRWCGRWLGWP2CPDCWPMRLPCGDG2DLGRMLPDFMGCLCPFPDMRLC2P3-PDC6-L',
  'swsh1':'21G18R25W16L11P25F10D13M16C31-GRWL2PFD2M2C4-WLFC4-2M', 'swsh10':'20G7R22W2L18P18F17D12M2N16C25-5GR2WL2P3F3DMN2C9-GRWP3FDM9-WDM', 'swsh10.5':'7G7R12W3L6P5F3D5M2N13C7-GP2FMNC-PMN4-P',
  'swsh11':'20G9R22W10L21P29F12D6M7N15C20-GRW3LP3FD2M3NC8-WLFD2NC8-NC', 'swsh12':'16G16R16W10L31P13F14D12M8N14C19-2GR2WL3PF2DM2N3C8-GWL2PNC7-GC', 'swsh12.5':'17G11R10W18L11P7F9D16M6N17C37-L',
  'swsh2':'23G13R19W18L20P18F14D15M13C21-2G2R2W2LP2FDMC4-GRWLPDM4-WM', 'swsh3':'18G16R20W12L17P15F19D15M24C20-G2RLFD2MC4-GRDMC2-GF', 'swsh3.5':'5G5R5W8P9F14DM2C19-W2PF-RWP2-R', 'swsh4':'22G7R13W20L20P20F9D18M16C20-2GRW2LP2FD2MC7-GWLFMC6-DC',
  'swsh4.5':'16G3R11W8LPF8DM7C7-P8-P', 'swsh5':'19G11R13W10L12P23F10D12M10C21-2GR2WL2P4F2DMC6-GRL4FM6-WD', 'swsh6':'19G9R18W7L22P18F15D6M14C31-G2R2W2L6P3F5DM4C13-G2R2W2PFDMC12-LMC',
  'swsh7':'17G6R25W12L20P12F13D19N16C25-3G2R6W2L6P3F3D8N5-3G3WL2PF3D4N5-2WP', 'swsh8':'27G22R36W24L21P25F24D13M6N25C21-2GRWL2PFD2M2C7-RWL3PDC7-L', 'swsh9':'16G11R17W8L19P12F12D10M9N14C23-G2R2W2L2P2DMN2C6-GRPC4-PFDC', 'xy0':'5G5R5W3D3M3Y9C',
  'xy1':'19G9R13W5L11P10F12D7M11Y17C25-YGWLDMY', 'xy10':'8G6R9WL11P19F4D6M8YN16C26-W2PDMYNC-P', 'xy11':'15G11R11W4LG9P8F7DMF7MYWYP3Y5N10C9-RMFMYP2-RY', 'xy12':'8G12R14W8L11P9FY9C26-YGRWP3C2-G2LC',
  'xy2':'10G10R11W6L7P5F10D2M7Y6N13C12-RLPC3-RNC', 'xy3':'9G5R12W8L9P21F4D5Y4N10C17-GWFN3-GF', 'xy4':'8G4R10W8L15P5F8D8M5Y6N13C22-LPDY3-LPM', 'xy5':'19G10R27W9L8P17F2D8M6Y4N11C23-GR3W2FD2M2Y', 'xy6':'12G3R4W7L9P4F2DM6Y16N18C15-L2P3N3C',
  'xy7':'12G6R7W4L7P5F5D5M5Y4N8C15-2GW2LPF2DNC-WFC', 'xy8':'17G9R21W10L17P13F7D2M11Y6N19C20-2R2W4P2-2P', 'xy9':'9G6R26W8L17P5F4D5M5YN9C18-3WPD2MC-W',
};
const lus = new Map();
/** Le type d'une carte ; rien pour un dresseur, une énergie ou une série plus récente que ce relevé. */
export function typeDe({ setId, number }) {
  if (!TYPES[setId]) return null;
  if (!lus.has(setId)) lus.set(setId, TYPES[setId].replace(/(\d+)(\D)/g, (_, n, t) => t.repeat(n)));
  const t = lus.get(setId)[Number(number) - 1];
  return t && t !== '-' ? t : null;
}

// --- Les reverses -----------------------------------------------------------------

/** « pokemon », « dresseur », « energie » (spéciale) ou « base » (énergie de base, illustrée d'un bord à l'autre). */
export const sorteDe = (c) => (/^Énergie/.test(c.name) ? (c.rarity === 'Commune' || / de base$/.test(c.name) || Number(c.number) >= (SANS_REVERSE[c.setId] ?? Infinity) ? 'base' : 'energie') : TYPES[c.setId] && !typeDe(c) ? 'dresseur' : 'pokemon');

/** Les énergies de base qui n'ont jamais été imprimées en reverse, à partir de ce numéro : TCGplayer n'en a jamais vu passer une (relevé le 2 janvier 2027). */
const SANS_REVERSE = { ecard1: 160, ex9: 101, ex13: 105, ex16: 103, hgss1: 115, col1: 88, xy1: 132 };
/** Cette carte existe-t-elle en reverse ? Les holos d'Aquapolis et de Skyridge, numérotées à part (H01…), n'en ont pas non plus. */
export const aUneReverse = (c) => !(Number(c.number) >= SANS_REVERSE[c.setId]) && !(/^ecard[23]$/.test(c.setId) && (/^H/.test(c.number) || Number(c.number) > c.official));

/**
 * Les séries, de la première à la dernière d'un même bloc. `dedans` : le reflet est dans l'illustration, pas autour ; `coeur` : sur le Pokémon lui-même.
 * `irise` : le film fait des arcs-en-ciel ; depuis Épée et Bouclier, c'est un miroir, qui ne renvoie que la couleur de la carte. `bord` : la bordure brille aussi.
 */
const REVERSES = [
  [/^lc$/, { motif: 'feux', irise: .5, bord: true }], // Legendary Collection
  [/^(ecard[123]|ex[1-4]|dp\d|pl\d|hgss\d|col1)$/, { motif: 'uni', irise: .2, bord: true }], // d'Expedition à Team Magma vs Team Aqua, puis de Diamant et Perle à L'Appel des Légendes
  [/^ex5$/, { motif: 'energies', dedans: true }], // Légendes Oubliées
  [/^ex[67]$/, { motif: 'energies', dedans: true, balle: true }], // Rouge Feu & Vert Feuille, Team Rocket Returns
  [/^ex8$/, { motif: 'moulinets', dedans: true }], // Deoxys
  [/^ex9$/, { motif: 'balles-etoiles', dedans: true }], // Émeraude
  [/^(ex10|exu)$/, { motif: 'balles-relief', dedans: true }], // Forces Cachées
  [/^ex1[1-46]$/, { motif: 'glace', dedans: true }], // d'Espèces Delta à Gardiens du Pouvoir
  [/^ex15$/, { motif: 'glace', dedans: true, coeur: true }], // Île des Dragons
  [/^(bw([2-9]|1\d)|xy([1-9]|1[01])|g1)$/, { motif: 'type', irise: .3 }], // de Pouvoirs Émergents à Offensive Vapeur
  [/^(sm\d|det1)/, { motif: 'grand-type', irise: .3 }], // Soleil et Lune
  [/^(swsh|cel25$)/, { motif: 'chevrons' }], // Épée et Bouclier
  [/^sv/, { motif: 'paves' }], // Écarlate et Violet
  [/^me02\.5$/, { motif: 'rond' }], // Héros Transcendants : le symbole du type, pas de reverse ordinaire
];
const reverseDe = (setId) => REVERSES.find(([serie]) => serie.test(setId))?.[1] ?? { motif: 'uni', ...(/^(bw|dv|dc|xy)/.test(setId) && { irise: .2 }) };

/** Où est l'illustration, [gauche, haut, droite, bas] de 0 à 1, mesurée sur une carte de chaque époque : un Pokémon, un dresseur, une énergie spéciale. */
const FENETRES = [
  [/^(lc|base|gym|neo|xy12)/, [.115, .127, .89, .525], [.115, .2, .89, .5], [.1, .13, .9, .6]],
  [/^ecard/, [.11, .13, .955, .487], [.08, .172, .9, .522], [.11, .09, .975, .675]],
  [/^ex/, [.085, .097, .925, .468], [.1, .158, .89, .5], [.055, .09, .945, .69]],
  [/^(dp|pl)/, [.082, .1, .918, .498], [.085, .137, .88, .497], [.055, .09, .945, .69]],
  [/^(hgss|col)/, [.07, .1, .93, .52], [.08, .147, .92, .54], [.065, .1, .935, .69]],
  [/^(bw|dv|xy|g1|dc)/, [.085, .1, .925, .498], [.095, .16, .91, .515], [.05, .1, .95, .63]],
  [/^(sm|det)/, [.08, .1, .92, .475], [.08, .145, .915, .52], [.045, .13, .955, .655]],
  [/^(swsh|cel)/, [.075, .1, .93, .475], [.08, .138, .92, .525], [.045, .135, .955, .645]],
  [/./, [.08, .096, .925, .475], [.08, .138, .92, .517], [.04, .135, .955, .64]],
];
/** La fenêtre d'une carte ; rien pour une énergie de base : son film va d'un bord à l'autre. */
export function fenetreDe(c) {
  const rang = { pokemon: 1, dresseur: 2, energie: 3 }[sorteDe(c)];
  return rang ? FENETRES.find(([serie]) => serie.test(c.setId ?? ''))[rang] : null;
}

/** Les holos ordinaires : un seul fond brillant par époque, derrière le Pokémon. */
const holoDe = (setId) => (/^base[123]$/.test(setId) ? 'etoiles' : /^(base|neo|gym|ecard|ex|dp|pl|hgss|col|np|pop)/.test(setId) ? 'cosmos' : /^(bw|dv)/.test(setId) ? 'traits' : /^(xy|g1|dc)/.test(setId) ? 'biais' : /^(sm|det)/.test(setId) ? 'toile' : /^(swsh|cel)/.test(setId) ? 'lignes' : 'mirage');

/**
 * La finition d'une carte : { genre, motif, dedans, … }. `genre` :
 * « alt », des sillons serrés qui suivent le dessin, comme une empreinte ; « full », de petites vagues gravées sur toute la carte ; « or », un doré satiné, gravé comme une alternative mais bien plus finement ;
 * « reimpression », gravée comme une alternative, avec de larges arcs-en-ciel, et sa bordure est dorée ; « ar », brillante et lisse ; « holo », seul le fond de l'illustration brille ; « brillante », toute la carte, sans relief ; « reverse » ; « mate ».
 */
export function finition(c, kind = '') {
  if (kind === 'reverse') return { genre: 'reverse', type: typeDe(c), energie: /^Énergie/.test(c.name), ...reverseDe(c.setId) };
  if (c.setId === '30th-c' || c.rarity === 'Collection Classique') return { genre: 'reimpression', doree: c.setId === '30th-c' };
  const n = Number(c.number);
  const r = c.rarity ?? '';
  if (ALT[c.setId]?.includes(n) || ['Illustration spéciale rare', 'RGB Rare', 'Futuristic Rare', 'Mega Attack Rare'].includes(r)) return { genre: 'alt' };
  // Le Bloc EX a deux exceptions, Espèces Delta et Île des Dragons : un film lisse autour de l'illustration et sur le Pokémon, pas derrière lui.
  if (r === 'Rare Holo' && (c.setId === 'ex15' ? !/ ex\b/.test(c.name) : c.setId === 'ex11' && !/ ex\b|☆/.test(c.name))) return { genre: 'holo', motif: 'glace', autour: true };
  if (r === 'Rare Holo' && /^ex/.test(c.setId) && sorteDe(c) === 'base') return { genre: 'brillante', motif: 'cosmos' };
  if (/^(ex|dp|pl|hgss|col)\d/.test(c.setId) && (/ ex( δ)?$/.test(c.name) || r === 'Rare Prime' || r === 'Rare Holo LV.X')) return { genre: 'brillante', motif: 'cosmos', contour: true }; // l'illustration et la bordure argentée, jamais le texte
  if (r === 'Hyper rare' || r === 'Méga Hyper Rare') return { genre: 'or' };
  if (r === 'Magnifique rare') return /^(bw|xy|sm|swsh|cel)/.test(c.setId) ? { genre: 'full', secrete: true } : { genre: 'brillante', motif: holoDe(c.setId) };
  if (pleineIllustration(c) || ['VMAX', 'VSTAR', 'Dresseur Full Art', 'Chromatique ultra rare', 'Shiny rare VMAX', 'Holo Rare VMAX', 'Holo Rare VSTAR', 'Rare Noir Blanc'].includes(r)) return { genre: 'full' };
  if (r === 'Illustration rare' || /^swsh.*(tg|gg)$/.test(c.setId)) return { genre: 'ar' };
  if (/^(Ultra Rare|Double rare|Holo Rare V|Shiny rare( V)?|LÉGENDE|Rare Prime|Rare Holo LV\.X|HIGH-TECH rare|Magnifique|Radieux Rare|Pikachu Rare)$/.test(r) || / (ex|EX|GX|V)$/.test(c.name)) return { genre: 'brillante', motif: holoDe(c.setId) };
  if (/Holo/.test(r) || (r === 'Rare' && /^(sv|me|30th)/.test(c.setId))) return { genre: 'holo', motif: holoDe(c.setId), dedans: true };
  return { genre: 'mate' };
}
/**
 * Le swirl : une petite galaxie en spirale, perdue dans le film « Cosmos », que les collectionneurs recherchent. Pokémon ne dit pas combien il y en a : ici, un holo du Bloc EX sur douze, à peu près un par display.
 * Une carte à swirl est rangée à part, sous le genre « swirl ».
 */
export const SWIRL = 12;
export const BONUS_SWIRL = 1.3; // ce qu'il ajoute au prix de la carte, dans le jeu
export const peutSwirl = (c) => /^ex/.test(c.setId ?? '') && finition(c).motif === 'cosmos';
/** Ce qu'un genre ajoute au nom d'une carte. */
export const nomGenre = (kind) => ({ reverse: ' reverse', promo: ', promo', swirl: ', avec un swirl' })[kind] ?? '';
/** Ce que la page en dit. */
export const nomFinition = ({ genre, motif }, kind = '') => ({
  alt: 'Texturée : des sillons comme une empreinte digitale', full: 'Texturée : de petites vagues sur toute la carte', or: 'Gravée et dorée', ar: 'Brillante et lisse', holo: 'Illustration holographique', reimpression: 'Réimpression gravée, brillante partout', brillante: 'Brillante',
  reverse: { feux: 'Reverse feux d’artifice', energies: 'Reverse à symboles d’énergie', moulinets: 'Reverse à moulinets', 'balles-etoiles': 'Reverse à Poké Balls et étoiles', 'balles-relief': 'Reverse à Poké Balls en relief', glace: 'Reverse brillante dans l’illustration', type: 'Reverse aux symboles de son type', 'grand-type': 'Reverse au grand symbole de son type', chevrons: 'Reverse en chevrons', paves: 'Reverse en galets, avec son médaillon', rond: 'Reverse au symbole d’énergie', uni: 'Reverse miroir' }[motif],
}[genre] ?? '') + (kind === 'swirl' ? ', avec un swirl' : '');
