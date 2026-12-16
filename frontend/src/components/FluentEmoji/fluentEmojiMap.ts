import artistPalette from '../../assets/fluent-emoji/artist_palette.png'
import blossom from '../../assets/fluent-emoji/blossom.png'
import brain from '../../assets/fluent-emoji/brain.png'
import cherryBlossom from '../../assets/fluent-emoji/cherry_blossom.png'
import clappingHands from '../../assets/fluent-emoji/clapping_hands.png'
import crossedSwords from '../../assets/fluent-emoji/crossed_swords.png'
import eyes from '../../assets/fluent-emoji/eyes.png'
import tearsOfJoy from '../../assets/fluent-emoji/face_with_tears_of_joy.png'
import glasses from '../../assets/fluent-emoji/glasses.png'
import glowingStar from '../../assets/fluent-emoji/glowing_star.png'
import grinningSmiling from '../../assets/fluent-emoji/grinning_face_with_smiling_eyes.png'
import leafFluttering from '../../assets/fluent-emoji/leaf_fluttering_in_wind.png'
import locked from '../../assets/fluent-emoji/locked.png'
import nextTrack from '../../assets/fluent-emoji/next_track_button.png'
import palmTree from '../../assets/fluent-emoji/palm_tree.png'
import partyPopper from '../../assets/fluent-emoji/party_popper.png'
import partyingFace from '../../assets/fluent-emoji/partying_face.png'
import haircut from '../../assets/fluent-emoji/person_getting_haircut.png'
import personRunning from '../../assets/fluent-emoji/person_running.png'
import raisedHand from '../../assets/fluent-emoji/raised_hand.png'
import raisingHands from '../../assets/fluent-emoji/raising_hands.png'
import ribbon from '../../assets/fluent-emoji/ribbon.png'
import sailboat from '../../assets/fluent-emoji/sailboat.png'
import scarf from '../../assets/fluent-emoji/scarf.png'
import seeNoEvilMonkey from '../../assets/fluent-emoji/see-no-evil_monkey.png'
import smilingEyes from '../../assets/fluent-emoji/smiling_face_with_smiling_eyes.png'
import smilingSunglasses from '../../assets/fluent-emoji/smiling_face_with_sunglasses.png'
import sparkles from '../../assets/fluent-emoji/sparkles.png'
import sparklingHeart from '../../assets/fluent-emoji/sparkling_heart.png'
import star from '../../assets/fluent-emoji/star.png'
import starStruck from '../../assets/fluent-emoji/star-struck.png'
import tShirt from '../../assets/fluent-emoji/t-shirt.png'
import ticket from '../../assets/fluent-emoji/ticket.png'
import warning from '../../assets/fluent-emoji/warning.png'
import wavingHand from '../../assets/fluent-emoji/waving_hand.png'
import foldedHands from '../../assets/fluent-emoji/folded_hands.png'
import loudlyCrying from '../../assets/fluent-emoji/loudly_crying_face.png'
import flexedBiceps from '../../assets/fluent-emoji/flexed_biceps.png'
import dottedLineFace from '../../assets/fluent-emoji/dotted_line_face.png'
import zanyFace from '../../assets/fluent-emoji/zany_face.png'
import screamingFace from '../../assets/fluent-emoji/face_screaming_in_fear.png'
import meltingFace from '../../assets/fluent-emoji/melting_face.png'
import heartHands from '../../assets/fluent-emoji/heart_hands.png'
import middleFinger from '../../assets/fluent-emoji/middle_finger.png'
import speakingHead from '../../assets/fluent-emoji/speaking_head.png'
import ninja from '../../assets/fluent-emoji/ninja.png'
import speechBalloon from '../../assets/fluent-emoji/speech_balloon.png'

export type FluentEmojiName =
  | 'artistPalette'
  | 'blossom'
  | 'brain'
  | 'cherryBlossom'
  | 'clappingHands'
  | 'crossedSwords'
  | 'eyes'
  | 'tearsOfJoy'
  | 'glasses'
  | 'glowingStar'
  | 'grinningSmiling'
  | 'leafFluttering'
  | 'locked'
  | 'nextTrack'
  | 'palmTree'
  | 'partyPopper'
  | 'partyingFace'
  | 'haircut'
  | 'personRunning'
  | 'raisedHand'
  | 'raisingHands'
  | 'ribbon'
  | 'sailboat'
  | 'scarf'
  | 'seeNoEvilMonkey'
  | 'smilingEyes'
  | 'smilingSunglasses'
  | 'sparkles'
  | 'sparklingHeart'
  | 'star'
  | 'starStruck'
  | 'tShirt'
  | 'ticket'
  | 'warning'
  | 'wavingHand'
  | 'foldedHands'
  | 'loudlyCrying'
  | 'flexedBiceps'
  | 'dottedLineFace'
  | 'zanyFace'
  | 'screamingFace'
  | 'meltingFace'
  | 'heartHands'
  | 'middleFinger'
  | 'speakingHead'
  | 'ninja'
  | 'speechBalloon'

export interface FluentEmojiEntry {
  url: string
  label: string
}

/** Centralized Microsoft Fluent Emoji (Color) artwork map. */
export const FLUENT_EMOJI_ART: Record<FluentEmojiName, FluentEmojiEntry> = {
  artistPalette: { url: artistPalette, label: 'Color palette' },
  blossom: { url: blossom, label: 'Yellow flower' },
  brain: { url: brain, label: 'Smart' },
  cherryBlossom: { url: cherryBlossom, label: 'Pink flower' },
  clappingHands: { url: clappingHands, label: 'Clap' },
  crossedSwords: { url: crossedSwords, label: 'Brave' },
  eyes: { url: eyes, label: 'Eyes' },
  tearsOfJoy: { url: tearsOfJoy, label: 'Haha' },
  glasses: { url: glasses, label: 'Glasses' },
  glowingStar: { url: glowingStar, label: 'Glowing star' },
  grinningSmiling: { url: grinningSmiling, label: 'Happy' },
  leafFluttering: { url: leafFluttering, label: 'Leaf' },
  locked: { url: locked, label: 'Private' },
  nextTrack: { url: nextTrack, label: 'Skip' },
  palmTree: { url: palmTree, label: 'Palm tree' },
  partyPopper: { url: partyPopper, label: 'Party' },
  partyingFace: { url: partyingFace, label: 'Yay' },
  haircut: { url: haircut, label: 'Hair' },
  personRunning: { url: personRunning, label: 'Speedy' },
  raisedHand: { url: raisedHand, label: 'Skin' },
  raisingHands: { url: raisingHands, label: 'High five' },
  ribbon: { url: ribbon, label: 'Bow' },
  sailboat: { url: sailboat, label: 'Sailboat' },
  scarf: { url: scarf, label: 'Scarf' },
  seeNoEvilMonkey: { url: seeNoEvilMonkey, label: 'Hidden' },
  smilingEyes: { url: smilingEyes, label: 'Smile' },
  smilingSunglasses: { url: smilingSunglasses, label: 'Cool' },
  sparkles: { url: sparkles, label: 'Extra' },
  sparklingHeart: { url: sparklingHeart, label: 'Love' },
  star: { url: star, label: 'Star' },
  starStruck: { url: starStruck, label: 'Wow' },
  tShirt: { url: tShirt, label: 'Clothes' },
  ticket: { url: ticket, label: 'Ticket' },
  warning: { url: warning, label: 'Warning' },
  wavingHand: { url: wavingHand, label: 'Wave' },
  foldedHands: { url: foldedHands, label: 'Please' },
  loudlyCrying: { url: loudlyCrying, label: 'Huhu' },
  flexedBiceps: { url: flexedBiceps, label: 'Strong' },
  dottedLineFace: { url: dottedLineFace, label: 'Invisible' },
  zanyFace: { url: zanyFace, label: 'Silly' },
  screamingFace: { url: screamingFace, label: 'Scared' },
  meltingFace: { url: meltingFace, label: 'Melting' },
  heartHands: { url: heartHands, label: 'Heart hands' },
  middleFinger: { url: middleFinger, label: 'Middle finger' },
  speakingHead: { url: speakingHead, label: 'Shout' },
  ninja: { url: ninja, label: 'Ninja' },
  speechBalloon: { url: speechBalloon, label: 'Words' },
}

/** Maps standard Unicode emoji tokens (including live-lobby wire payloads) to Fluent Emoji names. */
export const EMOJI_CHAR_TO_NAME: Record<string, FluentEmojiName> = {
  '🎨': 'artistPalette',
  '🌼': 'blossom',
  '🧠': 'brain',
  '🌸': 'cherryBlossom',
  '👏': 'clappingHands',
  '⚔️': 'crossedSwords',
  '⚔': 'crossedSwords',
  '👀': 'eyes',
  '😂': 'tearsOfJoy',
  '👓': 'glasses',
  '🌟': 'glowingStar',
  '😄': 'grinningSmiling',
  '🍃': 'leafFluttering',
  '🔒': 'locked',
  '⏭': 'nextTrack',
  '⏭️': 'nextTrack',
  '🌴': 'palmTree',
  '🎉': 'partyPopper',
  '🥳': 'partyingFace',
  '💇': 'haircut',
  '🏃': 'personRunning',
  '✋': 'raisedHand',
  '🙌': 'raisingHands',
  '🎀': 'ribbon',
  '⛵': 'sailboat',
  '🧣': 'scarf',
  '🙈': 'seeNoEvilMonkey',
  '😊': 'smilingEyes',
  '😎': 'smilingSunglasses',
  '✨': 'sparkles',
  '💖': 'sparklingHeart',
  '⭐': 'star',
  '🤩': 'starStruck',
  '👕': 'tShirt',
  '🎫': 'ticket',
  '⚠️': 'warning',
  '⚠': 'warning',
  '👋': 'wavingHand',
  '🙏': 'foldedHands',
  '😭': 'loudlyCrying',
  '💪': 'flexedBiceps',
  '🫥': 'dottedLineFace',
  '🤪': 'zanyFace',
  '😱': 'screamingFace',
  '🫠': 'meltingFace',
  '🫶': 'heartHands',
  '🖕': 'middleFinger',
  '🗣️': 'speakingHead',
  '🗣': 'speakingHead',
  '🥷': 'ninja',
  '💬': 'speechBalloon',
}

export type FluentEmojiKey = FluentEmojiName | string

export function resolveFluentEmojiName(key: FluentEmojiKey): FluentEmojiName | null {
  if (key in FLUENT_EMOJI_ART) return key as FluentEmojiName
  return EMOJI_CHAR_TO_NAME[key] ?? null
}

export function fluentEmojiUrl(key: FluentEmojiKey): string | null {
  const name = resolveFluentEmojiName(key)
  return name ? FLUENT_EMOJI_ART[name].url : null
}
