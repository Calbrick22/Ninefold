import {
  Activity, Apple, Baby, Bed, Bike, BookOpen, Brain, Briefcase, Calendar, Camera, Car, Clock, Code, Coffee, Dog,
  Droplet, Dumbbell, Feather, Flame, Flower2, Footprints, Gamepad2, Gift, Globe, GraduationCap, Hammer, HandHeart,
  Heart, HeartPulse, Home, Languages, Laptop, Leaf, Lightbulb, Medal, Mic, Moon, Mountain, Music, Palette, PenLine,
  PiggyBank, Plane, Rocket, Salad, Shield, Smile, Sparkles, Sprout, Star, Sun, Target, Timer, TrendingUp, Trophy,
  Users, Utensils, Wallet, Waves, Zap,
  type LucideIcon,
} from 'lucide-react'

/** The icons a goal or target can use, keyed by a stable name stored in the database. */
export const ICONS: Record<string, LucideIcon> = {
  target: Target, trophy: Trophy, medal: Medal, star: Star, rocket: Rocket, mountain: Mountain, flame: Flame, zap: Zap,
  dumbbell: Dumbbell, footprints: Footprints, bike: Bike, waves: Waves, activity: Activity, heartpulse: HeartPulse,
  moon: Moon, bed: Bed, sun: Sun, coffee: Coffee, apple: Apple, salad: Salad, utensils: Utensils, droplet: Droplet,
  brain: Brain, smile: Smile, sparkles: Sparkles, leaf: Leaf, sprout: Sprout, flower: Flower2, feather: Feather,
  book: BookOpen, graduation: GraduationCap, languages: Languages, lightbulb: Lightbulb, pen: PenLine, code: Code,
  laptop: Laptop, briefcase: Briefcase, trending: TrendingUp, piggybank: PiggyBank, wallet: Wallet, shield: Shield,
  heart: Heart, handheart: HandHeart, users: Users, baby: Baby, dog: Dog, home: Home, gift: Gift, music: Music,
  mic: Mic, palette: Palette, camera: Camera, gamepad: Gamepad2, hammer: Hammer, plane: Plane, globe: Globe, car: Car,
  clock: Clock, timer: Timer, calendar: Calendar,
}

export const ICON_NAMES = Object.keys(ICONS)

export function NfIcon({ name, size = 20, className = '', fallback = 'target' }: { name?: string; size?: number; className?: string; fallback?: string }) {
  const I = (name && ICONS[name]) || ICONS[fallback]
  return <I size={size} strokeWidth={1.8} className={className} aria-hidden="true" />
}
