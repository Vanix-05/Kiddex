/**
 * KIDDEX theme: the single source of truth for colors, fonts and sizing.
 *
 * `applyTheme()` (called once in main.tsx) writes every token below to a CSS
 * variable on <html>, e.g. `colors.buttonBg` -> `--color-button-bg`.
 * Stylesheets should only ever use those variables, never raw hex values.
 *
 * Contrast ratios (WCAG 2.x) are noted next to text/indicator colors.
 */
export const theme = {
  colors: {
    // Scene
    sky: '#A9DCF2',
    skyLight: '#D3EEF9',
    sea: '#6CC2E8',
    seaDeep: '#4FAEDB',

    // Card
    cardBg: '#FCF4E6',
    cardBorder: '#6B4A33',
    titlePillBg: '#F9DC9A',
    titleRays: '#F0A050',

    // Text
    text: '#4A3426', // 10.6:1 on cardBg
    textMuted: '#5C4636', // 8.1:1 on cardBg
    textSubtle: '#735A48', // 5.9:1 on cardBg
    link: '#9A4A16', // 5.7:1 on cardBg

    // Buttons: keep the mockup's soft orange and use dark brown text.
    buttonBg: '#F0A050',
    buttonBgHover: '#F3B068',
    buttonBorder: '#C77A36',
    buttonText: '#4A2A12', // 6.0:1 on buttonBg (AA)
    buttonDisabledBg: '#F2DEC6',
    buttonDisabledText: '#8C7360',

    // Inputs
    inputBg: '#FFFBF4',
    // Light border to match the mockup. Note: 1.9:1, below the WCAG 3:1
    // guideline for field outlines. The focused field gets a dark border + ring.
    inputBorder: '#C9B49E',
    inputBorderFocus: '#6B4A33',
    inputPlaceholder: '#7A6150', // 5.6:1 on inputBg (AA)
    inputIcon: '#6B4A33',

    // Selection (border + check badge). The badge and scale-up mean the
    // selected state never relies on color alone.
    selected: '#BF5A16', // ≥3:1 on cream and pink card backgrounds
    // Keyboard focus ring: the theme's deep orange (4.2:1 on the cream cards,
    // 3:1 on the sky), so it stays visible next to the soft orange buttons.
    focusRing: '#BF5A16',

    // Option card backgrounds
    tintLavender: '#DCD6F2',
    tintPink: '#F9D9D3',
    tintPeach: '#F9E4CB',
    tintPeriwinkle: '#DCDDF5',
    labelPillBg: '#FFF8EE',

    // Lavender: Ollie's face circle on the Welcome card's "Teacher? Log in here" link
    teacherButtonBg: '#DEDCF5',
    teacherButtonBgHover: '#E8E6FA',
    teacherButtonBorder: '#A9A3E0',
    teacherButtonEdge: '#8A83CC', // darker bottom edge

    // "Welcome, Student!" notebook popup
    notebookLine: '#EADCC9', // ruled lines on the paper
    notebookMargin: '#EBA59B', // thin red margin line
    tintMint: '#D6EEDC', // New Student photo
    newStudentButton: '#3A9156', // "Start here" (white text 3.9:1, large bold)
    newStudentButtonEdge: '#2B6E41',
    returningButton: '#7A70CC', // "Log in" (white text 4.2:1)
    returningButtonEdge: '#5D53B0',
    textOnDark: '#FFFFFF',

    // Notebook pages (School ID, one-time code, PIN code)
    stickyNote: '#F6EFE2', // step notes not reached yet
    stickyNoteOn: '#FFD89C', // the current step's note
    padlockBody: '#F6C94B', // Create PIN code page
    padlockShackle: '#C9A93A',
    videoBackdrop: '#000000', // behind the full-screen loading video

    // Ollie's flying wings (School ID transition)
    ollieWingFill: '#DCA26F',
    ollieWingLine: '#A8713F',
    ollieWingSpot: '#F6DCB6',

    // Student login storybook (the closed cover = the "Welcome, Student!" popup)
    storyCover: '#7A2634', // maroon hardcover
    storyCoverEdge: '#3F1019', // cover outline and bottom edge
    storyBoard: '#5F1B28', // inside of the boards, around the pages
    storyGold: '#E9C25A', // gold frame, bands and corner pieces
    storyGoldText: '#F6D27A', // gold words on the cover (6.9:1 on storyCover)
    // Ollie's live layers (StoryBook/OllieLive)
    ollieFace: '#FEF3E2', // eyelids
    ollieMouth: '#8A3A1C', // inside of the open beak
    mochiFace: '#FFB4BA', // pink Mochi's face, under the dizzy swirl eyes (LoadErrorScreen)

    // The kid's bedroom at night (components/Bedroom): the intro clip and the setup book's background.
    bedroomNight: '#0E102B', // behind every layer
    bedroomWash: 'rgba(16, 20, 58, 0.26)', // the room sits a little darker than the desk
    bedroomLampGlow: 'rgba(255, 190, 110, 0.2)', // warm round glow from the desk lamp
    bedroomWindowTint: 'rgba(120, 165, 255, 0.16)', // soft blue near the window
    bedroomVignette: 'rgba(8, 10, 34, 0.62)', // dark blue at the edges
    bedroomMoonbeam: 'rgba(190, 215, 255, 0.13)',
    bedroomDeskDim: 'rgba(10, 12, 36, 0.5)', // the desk while the room is in focus; the lamp's flicker
    bedroomDust: 'rgba(255, 236, 196, 0.9)',
    pencilLead: '#55504E', // the doodles on the page (dark grey pencil)
    // The setup storybook's drawn pages (Boy or Girl, the quiz): handwriting, tape, the pick.
    pencil: '#4A3526', // handwritten text
    storyPicked: '#F08A3C', // the picked card's outline
    storyStar: '#F6C453', // the gold star stamp and the stars beside "Question N of 5"
    storyChip: '#FFD08A', // the "Question N of 5" chip
    storyUnderline: '#E9A23B', // the wavy pencil underline under the title
    storyBoy: '#7FB0E8', // the Boy card's tape and ribbon
    storyGirl: '#F08AA6', // the Girl card's tape and ribbon
    storySky: '#BFE0F7', // the tape on a question's scene picture
    storyLeaf: '#9ED689', // a green sparkle doodle
    // Pick your buddy's left page (the meadow drawing)
    storyKicker: '#A85F1C', // "Meet the gang"
    storyTag: '#FFFAF0', // a buddy's name tag, and Back
    storyTagPickedText: '#3F2A18', // the picked buddy's name, on the orange tag
    storyRibbon: '#F6D27A', // the "Your match!" ribbon
    storyRibbonEnd: '#F2B84B', // its folded ends
    magicGlow: '#FFD76A', // the gold glow of the page the buddy reaches out of
    magicGlowSoft: 'rgba(255, 215, 106, 0)',
    speedLine: 'rgba(110, 104, 100, 0.55)', // pencil speed lines in the rush
    letterbox: '#1D1410', // the clip's bars (same as the bridge cutscene)
    letterboxText: '#FDF6EC',

    // Storybook setup screens
    stickerFill: '#FFFFFF', // white fill of the bubbly sticker text

    // Logo
    logoOrange: '#F08A4B',
    logoOutline: '#FFF6E8',
    logoShadow: '#E2B48A',

    // Teacher planner (paper, lines and margin reuse cardBg / notebookLine /
    // notebookMargin; text reuses text / textMuted / textSubtle).
    plannerCover: '#9A6542',
    plannerCoverDark: '#5A3923', // cover border
    plannerSpine: '#7E5134',
    plannerRing: '#8C8F96', // metal spiral
    plannerRingLight: '#D9DCE1',
    plannerInk: '#3E2A1E', // dark chips and active pills
    highlightBlue: '#CFE5F6', // "My class this week" highlighter
    tabYellow: '#F8DD8C',
    tabPink: '#F6C9CF',
    tabCoral: '#F1AA9C',
    tabNew: '#E6EEEA',
    bookmarkRed: '#C9483A', // white text 4.7:1
    bookmarkRedEdge: '#9C352B',
    bookmarkGreen: '#6CB874',
    bookmarkGreenEdge: '#4B8F55',
    bookmarkActiveEdge: '#C77A36',
    okText: '#2F7A45', // 5.0:1 on cream
    okBg: '#E3F3E5',
    okLine: '#8FCB9B',
    okFill: '#4E9F62',
    warnText: '#9A4A16', // "to check", "Not yet" (= link color)
    warnBg: '#FDE3C6',
    warnLine: '#F0B37A',
    infoText: '#2F6E99', // "Assigned" (5.3:1 on its chip)
    infoBg: '#E2F0FA',
    infoLine: '#9CC8E6',
    neutralBg: '#F2E8DA',
    neutralLine: '#D9C7AF',
    dangerText: '#B33A2E', // low % and Delete (5.6:1 on cream)
    barRed: '#E8918A',
    barYellow: '#F2C46B',
    barGreen: '#9ED4A0',
    barTrack: '#EDE2D2',
    barOrange: '#F2AB6F', // DepEd "Developing" in the band bars (between red and yellow)
    barToday: '#F6B26B', // today's bar in the Progress "Each day" chart
    barTrackDark: '#DDD3C6', // "Just started" in the band bars
    aiText: '#5D53B0', // the "AI" tag (= returningButtonEdge)
    aiBg: '#E8E5FA',
    aiLine: '#B9B2EC',
    stickyYellow: '#FCF0A6', // Ollie's note
    stickyBlue: '#DCEAFB', // the Teacher's "The Admin opened your classes" note (step 7)
    turnPhone: '#FDE6C4', // the sideways phone on the "Turn your phone sideways" card
    tape: '#F3C78E',
    tapeBlue: '#BFDDF2',
    codeYellow: '#FBEBA0', // one-time code chip
    gridLine: '#EAF0E6', // the class record's grid paper
    gridPaper: '#FFFDF6',
    sheetBorder: '#D9C3A3',
    clip: '#2B2A2E', // binder clips

    // A Student's level per topic (My Students → Open, step 8). Fill = path dots and
    // lanes; text = words and chips (on the cream cards #FFFDF8 / #FFF6E6).
    levelEasy: '#3F8F54',
    levelEasyText: '#2F7A45', // 5.2:1 on the topic card, 4.9:1 on the side card
    levelMedium: '#E39B3C',
    levelMediumText: '#A3600F', // 4.9:1 on the topic card, 4.6:1 on the side card
    levelHard: '#7D5BC4',
    levelHardText: '#6446AC', // 6.9:1 on the topic card, 6.5:1 on the side card
    levelTrail: '#C9A983', // the step line joining the dots

    // Main Lobby (the classroom): the HUD and cards over the game canvas.
    // Borders reuse cardBorder, text reuses text / textMuted, orange reuses the buttons.
    lobbySea: '#7FCBE6', // behind the canvas (same as the game's background)
    lobbyWood: '#D79A5C', // the Student card's wooden board
    lobbyWoodEdge: '#C3854A',
    lobbyChip: '#FFFFFF', // white chips, round icons and bubbles
    lobbyShadow: 'rgba(91, 58, 34, 0.22)', // flat drop shadow under buttons
    lobbyDim: 'rgba(70, 45, 25, 0.45)', // behind an open card
    lobbyHint: 'rgba(63, 38, 20, 0.85)', // the "WASD or click to walk" hint (white text 11:1)
    lobbyPin: '#EF6F5E', // the mission note's pin
    lobbyOnline: '#58B56A', // the green dot on name tags
    lobbyOnlineEdge: '#2F7A3F',
    lobbyXp: '#8BC97A', // XP bar stripes
    lobbyXpStripe: '#7DBB6C',
    lobbyKeyEdge: '#C8B39C', // bottom edge of a keyboard key

    // Star Students board (step 6): the Lobby card and the Teacher's Progress view.
    boardGold: '#F6C453', // 1st place dot and pin (dark brown number 8.4:1)
    boardSilver: '#DFE3EA', // 2nd place
    boardBronze: '#E7A774', // 3rd place
    boardPaper: '#FFFBF4', // pinned notes and rows
    boardPaperGold: '#FFF1C6', // 1st place's note
    boardFrame: '#A8743F', // the cork board's wooden frame
    boardPin: '#D4493A', // red pins
    boardYou: '#FFF1E2', // the Student's own row
    boardRibbonBg: '#F9EAD2', // last week's ribbons strip, table header
    boardRowLine: '#E6D3BD', // row borders
    boardLive: '#3F9A57', // the "Live" dot

    // Mini games (src/games). Quiz Show is purple, Match Up is teal, Fill the Blank is green, Tumbang Lata is orange.
    gameQuiz: '#7F74D6', // chip square, board frame, podium
    gameQuizEdge: '#5D53B0',
    gameQuizSoft: '#E8E5FA', // board header row
    gameMatch: '#3FB3A0',
    gameMatchEdge: '#2A8C7C',
    gameMatchSoft: '#D3F1EA',
    // Fill the Blank is green: the chip square and the classroom chalkboard.
    gameBlank: '#3E8C5F', // chip square (white pencil 4.4:1), number chip ring
    gameBlankEdge: '#2B6B47',
    gameLata: '#D9673B', // Tumbang Lata: chip square (white tin can 3.5:1), Results band, number chip
    gameLataEdge: '#B4522C',
    gameChalkboard: '#3D7258', // the board inside the wooden frame
    gameChalkDot: '#477E62', // the chalkboard's soft dotted texture
    gameBulb: '#FFE07A', // marquee bulbs, footlights
    gameBulbEdge: '#E0B23C',
    // Answer letters: A orange, B green, C purple, D blue (white letters, large bold)
    gameLetterA: '#EE9A45',
    gameLetterB: '#4FAE66',
    gameLetterC: '#8A7DE0',
    gameLetterD: '#4A9BE0',
    gameRight: '#4E9F62', // right answer border, dots (= okFill)
    gameRightBg: '#E3F3E5',
    gameRightPill: '#3A8A50', // "Right answer" pill (white text 4.6:1)
    gameWrong: '#E8655A', // coral: a wrong pick, its X, dots
    gameWrongBg: '#FDE6E1',
    gameCurrent: '#F2C14E', // the current progress dot's ring
    gameStar: '#F7C948',
    gameStarEdge: '#B98A1A',
    gameStarPale: '#EFE5CF',
    gameXpNew: '#F7D154', // new XP stripes
    gameXpNewStripe: '#EDBB32',
    gameSpotlight: 'rgba(255, 246, 214, 0.55)',
    gameShadow: 'rgba(74, 52, 38, 0.22)', // soft floor shadows
    gameDim: 'rgba(60, 40, 25, 0.5)', // behind the Pause card
    // Tumbang Lata's old street (scenes/LataScene.tsx; LataBoard.module.css is still used by Jeepney)
    lataSkyTop: '#CDEBF6',
    lataSkyLow: '#FFEBCC',
    lataSun: '#FFE3A3',
    lataHillFar: '#CFE6BE',
    lataHillNear: '#B9DCA6',
    lataString: '#B89A80', // the flag string
    lataFlag1: '#F2B8A8',
    lataFlag2: '#F7DC8F',
    lataFlag3: '#A9CFEF',
    lataFlag4: '#B9DFB0',
    lataFlag5: '#F5C79A',
    lataGround: '#EED9B6',
    lataGroundEdge: '#D9BE94',
    lataPlank: '#D9A574',
    lataLeg: '#D6D1C8', // the plank's stone legs
    lataTin: '#C9CED3', // a can's metal
    lataSlipper: '#6FB7E0', // the tsinelas
    lataSlipperLight: '#A9DCF2',
    lataBurst: '#FFE07A', // the KLANG! burst
    lataBurstText: '#C9483A',
    // Tirador's range (tumbang-lata/TiradorBoard.tsx, the whole screen): rice terraces, towers, maya birds
    rangeSkyTop: '#8FD0F0',
    rangeSkyMid: '#E6F4F1',
    rangeSkyLow: '#FCEBD0',
    rangeSun: '#FFE9A8',
    rangeCloud: '#FFFFFF',
    rangeTerrace: '#BFDDB0',
    rangeTerraceLine: '#A9CF97',
    rangeGrass: '#8CCB6A',
    rangeGrassLow: '#6DB255',
    rangeGrassEdge: '#5E9E48',
    rangeHill: '#7DBE5E',
    rangeBamboo: '#C9B25A',
    rangeBambooLine: '#7A6A2A',
    rangeCrate: '#E2B678',
    rangeCrateLine: '#8A5A35',
    rangeCrateCross: '#B88A52',
    rangePot: '#C9744A',
    rangePotRim: '#B5623B',
    rangePotLine: '#7A3F25',
    rangePotShine: '#E7A57A',
    rangeSling: '#8A5A35',
    rangeSlingLight: '#B8844F',
    rangeBand: '#6B3A22',
    rangePocket: '#5A3020',
    rangeInk: '#6B4A33',
    rangeMaya: '#A8714A',
    rangeMayaCap: '#7A4A2A',
    rangeSplit: '#4A9BE0',
    rangeSplitCap: '#2F7DC2',
    rangeHeavy: '#6B5A4A',
    rangeHeavyCap: '#4A3B2E',
    rangeBelly: '#FFF3DF',
    rangeEye: '#2A1A10',
    rangeBeak: '#F2B544',
    rangeBanig: '#B9A58A',
    rangeBanigLine: '#7A6A55',
    rangeSign: '#FFF8EA',
    rangeSignEdge: '#7A4F33',
    rangeSignPost: '#8A5A35',
    rangeStone: '#E4DDD5',
    // Pamingwit's lagoon (scenes/PondScene.tsx) and its play area (pamingwit/FishBoard.tsx)
    gameFish: '#2E86A8', // Pamingwit: chip square (white fish 4.1:1), Results band, number chip
    pondSkyTop: '#CDEBF6',
    pondSkyLow: '#FFF0D6',
    pondSun: '#FFE3A3',
    pondHillFar: '#CFE6BE',
    pondHillNear: '#B9DCA6',
    pondWaterTop: '#9FD8E3',
    pondWaterLow: '#6FBFD2',
    pondWaterLine: '#E9F7F8',
    pondWave: '#D7F0F3',
    pondReed: '#7FB27A',
    pondCattail: '#B98A5E',
    pondLily: '#8CC78A',
    pondLilyFlower: '#F4B6C2',
    pondDock: '#E3C28F',
    pondDockLine: '#CFA872',
    pondDockEdge: '#C99D66',
    pondDockBeam: '#B98A5E',
    pondDockPost: '#A87C52',
    pondPole: '#C49A5A',
    pondPoleLight: '#E7C98C',
    pondPoleNode: '#A87C52',
    pondLine: '#5B4636',
    pondFloat: '#E8655A',
    pondSplash: '#EAF8FA',
    pondSplashEdge: '#9FD8E3',
    pondCheek: '#F6A5A0',
    // Fish bodies: the answer letter's color, a darker fin
    fishFinA: '#C77A2E',
    fishFinB: '#3A8A50',
    fishFinC: '#6B5FC2',
    fishFinD: '#3279BD',
    // Talon's bamboo grove at dusk (scenes/GroveScene.tsx) and its play area (talon/TalonBoard.tsx)
    gameTalon: '#3F8A5A', // Talon: chip square (white leaf), Results band, number chip
    gameHabulan: '#B9781A', // Habulan: chip square (white egg), Results band, number chip
    gameBasaan: '#C2477F', // Basaan: chip square (white drop 4.6:1), Results band, number chip
    // Basaan's fiesta plaza (basaan/BasaanBoard.tsx, first person, the whole screen)
    plazaSkyTop: '#9FD3EE',
    plazaSkyLow: '#E3F3F4',
    plazaCloud: '#FFFFFF',
    plazaGround: '#E9DBC2',
    plazaGroundNear: '#F3E7D2',
    plazaTile: '#DCC7A6',
    plazaFar: '#E9D9C6', // the church and houses far away (no outlines)
    plazaFarShade: '#D7C2AA',
    plazaTree: '#BFDDB0',
    plazaString: '#B89C80',
    plazaWood: '#C8955A',
    plazaWoodLight: '#E0B47C',
    plazaWoodDark: '#7E5A3C',
    plazaPost: '#A87B55',
    plazaCounter: '#F3D9A8',
    plazaCrate: '#E2B678',
    plazaCrateLine: '#B88A52',
    plazaAwningRed: '#E8655A',
    plazaAwningBlue: '#4A9BE0',
    plazaAwningGreen: '#4FAE66',
    plazaAwningStripe: '#FFFFFF',
    plazaGoods: '#9C6B9E',
    plazaMud: '#8E6442',
    plazaMudDark: '#6E4A2F',
    plazaMudBall: '#7A5236',
    plazaMudLight: '#A27A57',
    plazaClean: '#BFE6F5',
    plazaCleanDark: '#8CCBE6',
    plazaCheek: '#F7A9A0',
    plazaMouth: '#F28B7E',
    plazaEye: '#2A1A10',
    plazaWater: '#5DB9E4',
    plazaWaterDeep: '#3FA7DA',
    plazaWaterLight: '#BFE9FA',
    plazaTank: '#E6F6FC',
    plazaBlaster: '#F29A3A',
    plazaNozzle: '#4FAE66',
    plazaNozzleTip: '#FFD25A',
    plazaSkin: '#F6CDA8',
    plazaBucket: '#4A9BE0',
    plazaBucketRim: '#2F7DC2',
    plazaHandle: '#9A9A9A',
    plazaWarn: '#D4574B',
    plazaFlag1: '#E8655A',
    plazaFlag2: '#F2B544',
    plazaFlag3: '#4FAE66',
    plazaFlag4: '#4A9BE0',
    plazaFlag5: '#C2477F',
    gameSipa: '#4F5BD5', // Sipa: chip square (white sipa 5.6:1), Results band, number chip
    // Sipa's covered court at dusk (sipa/SipaBoard.tsx, the whole screen)
    courtSkyTop: '#4B4A86',
    courtSkyMid: '#9A6E9E',
    courtSkyLow: '#F0A578',
    courtRoofs: '#5C4B7E',
    courtFloor: '#E2BC8A',
    courtFloorNear: '#EFD2A6',
    courtPlank: '#D3A873',
    courtGlow: '#FFF4D6',
    courtLine: '#FFFFFF',
    courtWall: '#7A4F33',
    courtWallLight: '#F4E3C6',
    courtBrickShadow: '#5E3C27',
    courtStone: '#A99F95',
    courtStoneDark: '#6F655C',
    courtStoneLabel: '#E4DDD5',
    courtTile1: '#F2B6C6',
    courtTile2: '#F7D58B',
    courtTile3: '#A9DCC4',
    courtTile4: '#B9C8F2',
    courtTile5: '#F5C2A0',
    courtPower: '#FFF3C4',
    courtPowerLine: '#C98A1E',
    courtSipa: '#F6E7C8',
    courtTassel1: '#E8655A',
    courtTassel2: '#F7C548',
    courtTassel3: '#4A9BE0',
    courtBilao: '#DDB47A',
    courtBilaoWeave: '#CC9E62',
    courtBilaoRim: '#8A5A35',
    courtBilaoShine: '#F3D9A8',
    courtLock: '#FFECA0',
    gameFlappy: '#2A8FB0', // Flappy Buddy: chip square (white wing 3.7:1, icon only), Results band, number chip, Ready button
    // Flappy Buddy's beach and sea (flappy/FlappyBoard.tsx, the whole screen)
    beachSkyTop: '#7FC8EE',
    beachSkyMid: '#D7F0F4',
    beachSkyLow: '#FBE8C8',
    beachSun: '#FFE9A8',
    beachCloud: '#FFFFFF',
    beachIsland: '#8CC48A',
    beachSeaTop: '#5FC2D6',
    beachSeaLow: '#2E9BB8',
    beachWave: '#E6F8FA',
    beachSand: '#F2DDB0',
    beachTrunk: '#9A6B45',
    beachLeaf: '#4F9A52',
    beachCoconut: '#7A5A35',
    beachGull: '#FFFFFF',
    beachGullBeak: '#F2B544',
    flappyPole: '#C9B25A', // the bamboo columns (kawayan)
    flappyPoleEdge: '#7A6A2A',
    flappyPoleShine: '#E3D186',
    flappyTie: '#B5623B',
    flappyTieEdge: '#7A3F25',
    flappyPaper: '#FFF6E2', // the buddy's paper wings
    flappyStripe: '#E8655A',
    flappySpar: '#B48A3A',
    flappyStrap: '#8A5A35',
    flappyBanig: '#B9A58A', // Buddy Help: the banig over a gap
    flappyBanigEdge: '#7A6A55',
    flappyShell: '#F7C548',
    flappyShellEdge: '#B98A1A',
    flappyShellGlow: '#FFF3B0',
    flappySign: '#FFF8EA',
    flappySignEdge: '#7A4F33',
    flappyStone: '#E4DDD5',
    flappyStoneBadge: '#9A9088',
    flappyReadyShadow: '#1D6A84',
    groveSkyTop: '#6E7BB8',
    groveSkyMid: '#D79AA6',
    groveSkyLow: '#F4C79A',
    groveMoon: '#FFF1D2',
    groveStalkFar: '#9A8FC0',
    groveStalkNear: '#7E86B0',
    groveHillFar: '#6E8F6A',
    groveHillNear: '#5C7D58',
    groveFly: '#FFF6B0', // fireflies, the landing dot
    groveBoardTop: '#5E6AA6', // the play area's own sky
    groveBoardLow: '#C996A6',
    groveBoardStalk: '#7D74A8',
    groveLeaf: '#6E9E52',
    groveLeafLight: '#86B45E',
    bamboo: '#8DB85A',
    bambooDark: '#5F8F3A',
    bambooRing: '#4F7A30',
    bambooTop: '#C9DE9A',
    bambooTie: '#C49A5A', // the rope ties on a platform, the sign's strings
    talonCharge: '#FFB547', // the charge ring
    // Jeepney's town street (scenes/StreetScene.tsx) and its road seen from above (jeepney/RunnerBoard.tsx)
    gameJeep: '#C2472F', // Jeepney: chip square (white jeepney 4.9:1), Results band, number chip
    streetSkyTop: '#CFE6F5',
    streetSkyLow: '#FFF1DA',
    streetSun: '#FFE3A3',
    streetHouse: '#EBD9C3',
    streetHouseAlt: '#E4D3C6',
    streetRoof: '#DDBFA8',
    streetRoofAlt: '#D9C7B5',
    streetWindow: '#F6EDE2',
    streetPost: '#CDB8A6',
    streetWalk: '#EADFCF',
    streetWalkEdge: '#D6C6B0',
    roadGrass: '#B9DB9A',
    roadTree: '#7DBB6A',
    roadTreeLight: '#94CC7E',
    roadShoulder: '#E6D8C4',
    roadAsphalt: '#8D8C93',
    roadLine: '#F4EFE6',
    roadBamboo: '#C49A5A',
    roadCone: '#F08A3C',
    jeepBody: '#C2472F',
    jeepRoof: '#2E8C8A',
    jeepStripe: '#F2C14E',
    jeepChrome: '#D9DEE3',
    jeepGlass: '#BFE3F2',
    jeepSign: '#FFF4DE',
    jeepBrake: '#E8402F',
    roadCoin: '#F6C343',
    roadCoinRing: '#D99A1E',
    roadCoinShine: '#FFF4C8',
    roadHole: '#5E5B63',
    roadHoleDeep: '#45424A',
    roadDust: '#EDE3D2',
    roadDustEdge: '#BFAF98',
    roadChicken: '#FFFDF8',
    roadChickenTail: '#E6D8C4',
    roadChickenComb: '#E8402F',
    roadChickenBeak: '#F2A33A',
    roadTrike: '#4A9BE0',
    roadTrikeRoof: '#2F6FAF',
    roadTrikeBike: '#3E7CC0',
    roadTrikeTire: '#2E2A2A',
    roadComboHot: '#FFB547',
    roadComboLost: '#EFE7DA',
    // Habulan's farm (scenes/FarmScene.tsx) and its farmyard (habulan/HabulanBoard.tsx)
    farmSkyTop: '#CDEBF6',
    farmSkyLow: '#FFF0D6',
    farmSun: '#FFE3A3',
    farmHillFar: '#CFE6BE',
    farmHillNear: '#B9DCA6',
    farmHutRoof: '#E3C28F',
    farmHutWall: '#EBD9C3',
    farmHutDoor: '#D9BE94',
    farmGrass: '#CFE6BE', // the play area around the yard
    farmYard: '#B6DA92',
    farmYardEdge: '#9CC77A',
    farmTile: '#A8D184',
    farmStraw: '#F2DDA4', // the pen's floor
    farmStrawLine: '#D9BC7A',
    farmPost: '#C49A5A',
    farmHen: '#FFF8EC',
    farmHenWing: '#F1E6D4',
    farmHenTail: '#E9DDCB',
    farmHenComb: '#E8655A',
    farmHenBeak: '#F2B544',
    farmHenFeet: '#E0A13A',
    farmEye: '#2A1A10',
    farmZzz: '#8C7BC8', // Zzz and the wake ring
    farmEgg: '#FFF6E2',
    farmNest: '#C8955A',
    farmNestIn: '#8E6440',
    farmNestStraw: '#E8C48A',
    farmChick: '#FFE27A',
    farmChickBlue: '#9CCBF2',
    farmChickGold: '#FFC93D',
    farmChickBeak: '#F2A33A',
    farmBaleTop: '#F3D68A',
    farmBaleLeft: '#E2BE68',
    farmBaleRight: '#D6AE55',
    farmBaleLine: '#B98A3A',
    farmCorn: '#F6C443',
    farmCornLine: '#D99A1E',
    farmCornLeaf: '#7FB27A',
    farmBok: '#FFD9CF', // the BOK! burst when a hen catches the kid
    farmWarn: '#FFB547', // a hen's wake meter
    // Theater stage
    stageCurtain: '#E0584E',
    stageCurtainDark: '#B8413A',
    stageCurtainLight: '#EF7D70',
    stageGold: '#F2C14E',
    stageGoldDark: '#C9952E',
    stageWall: '#C8C0EE',
    stageWallLight: '#DCD6F7',
    stageFloor: '#E6BC88',
    stageFloorDark: '#C99560',
    stageRug: '#A79DE6',
    stageRugEdge: '#8F84D9',
    stageFootBase: '#7A5338',
    // Match Corner room
    roomWall: '#FBEBD3',
    roomPanel: '#F1D6AE',
    roomPanelLine: '#DDB988',
    roomFloor: '#EBC48E',
    roomFloorLine: '#D7A86E',
    roomRug: '#7FD0BE',
    roomRugLight: '#A2DFD0',
    roomWindow: '#FFFDF7',
    corkBoard: '#E3B67E',
    corkDot: '#D29E62',
    woodFrame: '#C98A4B',
    woodFrameDark: '#9C6230',
    // Match Up pair colors: card fill + yarn
    pairTeal: '#D3F1EA',
    pairTealYarn: '#2FA593',
    pairPink: '#FBDCE6',
    pairPinkYarn: '#E2668F',
    pairYellow: '#FCEFB4',
    pairYellowYarn: '#D9A920',
    pairBlue: '#D7EAFB',
    pairBlueYarn: '#3E8FD6',
    pairPurple: '#E5DFFA',
    pairPurpleYarn: '#8073D9',
    yarnPicked: '#EE9A45', // the yarn hanging from a picked card

    // Admin page (/admin): maroon top bar (storyCover, storyGold), tan page, light surfaces; text and buttons reuse the tokens above.
    adminActiveBg: '#D6EEDC', // "Active" badge
    adminActiveText: '#2B6E41', // 5.4:1 on adminActiveBg
    adminOffBg: '#ECE3D6', // "Off" badge
    adminOffText: '#5C4636', // 7.0:1 on adminOffBg
    adminScrim: 'rgba(74, 52, 38, 0.45)', // behind a popup
    adminSkeleton: '#EFE4D3', // loading placeholder bars
    adminPageBg: '#F5E9D6', // the warm tan page behind the cards and table
    adminSurface: '#FFFDF8', // cards, the table, search and filter
    adminTableHead: '#F8EEDD', // the table's header row
    adminRowLine: '#EFE2CD', // thin lines between table rows
  },

  fonts: {
    body: "'Fredoka', 'Baloo 2', 'Nunito', system-ui, sans-serif",
    display: "'Fredoka', 'Baloo 2', 'Nunito', system-ui, sans-serif",
    /** Handwriting: the text written on the setup storybook's Boy or Girl and quiz pages. */
    hand: "'Patrick Hand', 'Fredoka', 'Baloo 2', system-ui, sans-serif",
  },

  radii: {
    sm: '12px',
    md: '18px',
    lg: '24px',
    xl: '36px',
    pill: '999px',
  },

  sizes: {
    tapTarget: '48px', // minimum height/width for anything tappable
    controlHeight: '56px', // buttons and inputs
    cardBorder: '3px',
    inputBorder: '1.5px',
    // Sun in the scene background. Shared so layouts can keep clear of it.
    sun: 'clamp(110px, min(13vw, 20vh), 210px)',
    sunInset: '4vw',
  },

  shadows: {
    card: '0 10px 0 rgba(107, 74, 51, 0.12), 0 18px 40px rgba(60, 110, 140, 0.18)',
    button: '0 4px 0 #C77A36',
  },
} as const

/** camelCase -> kebab-case, e.g. buttonBg -> button-bg */
const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

const prefixes: Record<keyof typeof theme, string> = {
  colors: 'color',
  fonts: 'font',
  radii: 'radius',
  sizes: 'size',
  shadows: 'shadow',
}

/** Writes all theme tokens to CSS variables on the root element. */
export function applyTheme(root: HTMLElement = document.documentElement) {
  for (const group of Object.keys(theme) as (keyof typeof theme)[]) {
    for (const [key, value] of Object.entries(theme[group])) {
      root.style.setProperty(`--${prefixes[group]}-${kebab(key)}`, value)
    }
  }
}
