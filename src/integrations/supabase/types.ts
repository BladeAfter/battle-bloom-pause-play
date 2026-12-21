export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bloom_clans: {
        Row: {
          clan: string
          description: string | null
          emblem: number | null
          research: number | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          clan: string
          description?: string | null
          emblem?: number | null
          research?: number | null
          title?: string | null
        }
        Update: {
          clan?: string
          description?: string | null
          emblem?: number | null
          research?: number | null
          title?: string | null
        }
        Relationships: []
      }
      bloom_explorers: {
        Row: {
          buffs: number[]
          defense: number[] | null
          duel: Json | null
          garden: NonNullable<Json>
          habitat: number
          harvested: string | null
          incubator: number
          joined: string | null
          notify: boolean | null
          patrol_stage: number | null
          patrol_start: string | null
          peak: number
          player: string
          rating: number | null
          season: number | null
          seen: string | null
          tag: string | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          buffs?: number[]
          defense?: number[] | null
          duel?: Json | null
          garden?: NonNullable<Json>
          habitat?: number
          harvested?: string | null
          incubator?: number
          joined?: string | null
          notify?: boolean | null
          patrol_stage?: number | null
          patrol_start?: string | null
          peak?: number
          player: string
          rating?: number | null
          season?: number | null
          seen?: string | null
          tag?: string | null
          xp?: number
        }
        Update: {
          buffs?: number[]
          defense?: number[] | null
          duel?: Json | null
          garden?: NonNullable<Json>
          habitat?: number
          harvested?: string | null
          incubator?: number
          joined?: string | null
          notify?: boolean | null
          patrol_stage?: number | null
          patrol_start?: string | null
          peak?: number
          player?: string
          rating?: number | null
          season?: number | null
          seen?: string | null
          tag?: string | null
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "bloom_explorers_player_fkey"
            columns: ["player"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      bloom_log: {
        Row: {
          action: string | null
          detail: Json | null
          gain: number | null
          moment: string | null
          player: string | null
          ticket: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          detail?: Json | null
          gain?: number | null
          moment?: string | null
          player?: string | null
          ticket: string
          value?: number | null
        }
        Update: {
          action?: string | null
          detail?: Json | null
          gain?: number | null
          moment?: string | null
          player?: string | null
          ticket?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bloom_log_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "bloom_explorers"
            referencedColumns: ["player"]
          },
        ]
      }
      bloom_members: {
        Row: {
          clan: string | null
          player: string
          points: number | null
          role: number | null
        }
        ComputedFields: never
        Insert: {
          clan?: string | null
          player: string
          points?: number | null
          role?: number | null
        }
        Update: {
          clan?: string | null
          player?: string
          points?: number | null
          role?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bloom_members_clan_fkey"
            columns: ["clan"]
            isOneToOne: false
            referencedRelation: "bloom_clans"
            referencedColumns: ["clan"]
          },
          {
            foreignKeyName: "bloom_members_player_fkey"
            columns: ["player"]
            isOneToOne: true
            referencedRelation: "bloom_explorers"
            referencedColumns: ["player"]
          },
        ]
      }
      bloom_referrals: {
        Row: {
          code: string
          created_at: string
          inviter_id: string | null
          telegram_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          inviter_id?: string | null
          telegram_id: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          inviter_id?: string | null
          telegram_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloom_referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bloom_referrals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      bloom_rules: {
        Row: {
          id: boolean
          settings: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id: boolean
          settings: NonNullable<Json>
        }
        Update: {
          id?: boolean
          settings?: NonNullable<Json>
        }
        Relationships: []
      }
      bloom_runs: {
        Row: {
          chance: number | null
          collected: boolean | null
          due: string | null
          player: string | null
          squad: string[] | null
          success: boolean | null
          ticket: string
          zone: number | null
        }
        ComputedFields: never
        Insert: {
          chance?: number | null
          collected?: boolean | null
          due?: string | null
          player?: string | null
          squad?: string[] | null
          success?: boolean | null
          ticket: string
          zone?: number | null
        }
        Update: {
          chance?: number | null
          collected?: boolean | null
          due?: string | null
          player?: string | null
          squad?: string[] | null
          success?: boolean | null
          ticket?: string
          zone?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bloom_runs_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "bloom_explorers"
            referencedColumns: ["player"]
          },
        ]
      }
      bloom_seasons: {
        Row: {
          division: number | null
          player: string
          season: number
        }
        ComputedFields: never
        Insert: {
          division?: number | null
          player: string
          season: number
        }
        Update: {
          division?: number | null
          player?: string
          season?: number
        }
        Relationships: [
          {
            foreignKeyName: "bloom_seasons_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "bloom_explorers"
            referencedColumns: ["player"]
          },
        ]
      }
      bloom_sessions: {
        Row: {
          player: string
          started: string
          touched: string
        }
        ComputedFields: never
        Insert: {
          player: string
          started?: string
          touched?: string
        }
        Update: {
          player?: string
          started?: string
          touched?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloom_sessions_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      bloom_titans: {
        Row: {
          day: string
          hp: number | null
          maximum: number | null
        }
        ComputedFields: never
        Insert: {
          day: string
          hp?: number | null
          maximum?: number | null
        }
        Update: {
          day?: string
          hp?: number | null
          maximum?: number | null
        }
        Relationships: []
      }
      bloom_tower_progress: {
        Row: {
          day: string
          dna: number
          floor: number
          player: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          dna: number
          floor: number
          player: string
        }
        Update: {
          day?: string
          dna?: number
          floor?: number
          player?: string
        }
        Relationships: [
          {
            foreignKeyName: "bloom_tower_progress_player_fkey"
            columns: ["player"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      community_rewards: {
        Row: {
          claimed_at: string
          dna: number
          telegram_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          dna: number
          telegram_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          dna?: number
          telegram_id?: string
          user_id?: string
        }
        Relationships: []
      }
      cultivation_claims: {
        Row: {
          amount: number
          boss_stage: number
          claimed_at: string
          hours: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          boss_stage: number
          claimed_at?: string
          hours: number
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          boss_stage?: number
          claimed_at?: string
          hours?: number
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cultivation_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      deposit_reward_claims: {
        Row: {
          ep: number
          match_id: string
          ordinal: number
          reward_day: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ep: number
          match_id: string
          ordinal: number
          reward_day: string
          user_id: string
        }
        Update: {
          ep?: number
          match_id?: string
          ordinal?: number
          reward_day?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_reward_claims_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "garden_results"
            referencedColumns: ["match"]
          },
          {
            foreignKeyName: "deposit_reward_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      deposit_reward_plans: {
        Row: {
          order_id: string
          paid_ep: number
          principal_ep: number
          start_day: string
          steps: number
          target_ep: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          order_id: string
          paid_ep?: number
          principal_ep: number
          start_day: string
          steps?: number
          target_ep: number
          user_id: string
        }
        Update: {
          order_id?: string
          paid_ep?: number
          principal_ep?: number
          start_day?: string
          steps?: number
          target_ep?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposit_reward_plans_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "ton_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_reward_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      discovery_history: {
        Row: {
          created_at: string
          dna_gain: number
          duplicate: boolean
          free: boolean
          id: number
          rarity: number
          species: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dna_gain?: number
          duplicate?: boolean
          free?: boolean
          id?: never
          rarity: number
          species: number
          user_id: string
        }
        Update: {
          created_at?: string
          dna_gain?: number
          duplicate?: boolean
          free?: boolean
          id?: never
          rarity?: number
          species?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discovery_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      economy_ledger: {
        Row: {
          amount: number
          created_at: string
          id: string
          operation: string
          reference: string
          resource: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          operation: string
          reference: string
          resource: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          operation?: string
          reference?: string
          resource?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "economy_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      flower_fragments: {
        Row: {
          created_at: string | null
          kept: NonNullable<Json>
          original: NonNullable<Json>
          owner: string
          source_id: string
          species: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          kept: NonNullable<Json>
          original: NonNullable<Json>
          owner: string
          source_id: string
          species: number
        }
        Update: {
          created_at?: string | null
          kept?: NonNullable<Json>
          original?: NonNullable<Json>
          owner?: string
          source_id?: string
          species?: number
        }
        Relationships: [
          {
            foreignKeyName: "flower_fragments_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      flower_mines: {
        Row: {
          fragments: number
          owner: string
          paid: number
          rank: number
          remainder: number
          settled: number
          species: number
        }
        ComputedFields: never
        Insert: {
          fragments?: number
          owner: string
          paid?: number
          rank: number
          remainder?: number
          settled: number
          species: number
        }
        Update: {
          fragments?: number
          owner?: string
          paid?: number
          rank?: number
          remainder?: number
          settled?: number
          species?: number
        }
        Relationships: [
          {
            foreignKeyName: "flower_mines_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      game_config: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      game_operations: {
        Row: {
          created_at: string
          request: string
          response: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          request: string
          response: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          request?: string
          response?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_operations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      garden_mutants: {
        Row: {
          created_at: string
          genes: NonNullable<Json>
          id: string
          rarity: number
          slot: number
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          genes: NonNullable<Json>
          id: string
          rarity?: number
          slot?: number
          user_id: string
          xp?: number
        }
        Update: {
          created_at?: string
          genes?: NonNullable<Json>
          id?: string
          rarity?: number
          slot?: number
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "garden_mutants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      garden_results: {
        Row: {
          created_at: string
          kills: number
          match: string
          owner: string
          won: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kills?: number
          match: string
          owner: string
          won: boolean
        }
        Update: {
          created_at?: string
          kills?: number
          match?: string
          owner?: string
          won?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "garden_results_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      genesis_batches: {
        Row: {
          count: number
          created_at: string
          drops: NonNullable<Json>
          finished: boolean
          price: number
          request: string
          revealed: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count: number
          created_at?: string
          drops: NonNullable<Json>
          finished?: boolean
          price: number
          request: string
          revealed?: number[]
          user_id: string
        }
        Update: {
          count?: number
          created_at?: string
          drops?: NonNullable<Json>
          finished?: boolean
          price?: number
          request?: string
          revealed?: number[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "genesis_batches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      hybrid_discoveries: {
        Row: {
          a: number
          b: number
          base_rarity: number
          created_at: string
          id: string
          pending: boolean
          rarity: number
          species: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          a: number
          b: number
          base_rarity: number
          created_at?: string
          id?: string
          pending?: boolean
          rarity: number
          species: number
          user_id: string
        }
        Update: {
          a?: number
          b?: number
          base_rarity?: number
          created_at?: string
          id?: string
          pending?: boolean
          rarity?: number
          species?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hybrid_discoveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      plant_collection: {
        Row: {
          acquired_at: string
          bioimplant: number
          genetic_stage: number
          hybrid_form: number | null
          id: string
          locked: boolean
          origin: string | null
          rarity: number
          representative: boolean
          species: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          bioimplant?: number
          genetic_stage?: number
          hybrid_form?: number | null
          id?: string
          locked?: boolean
          origin?: string | null
          rarity?: number
          representative?: boolean
          species: number
          user_id: string
        }
        Update: {
          acquired_at?: string
          bioimplant?: number
          genetic_stage?: number
          hybrid_form?: number | null
          id?: string
          locked?: boolean
          origin?: string | null
          rarity?: number
          representative?: boolean
          species?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plant_collection_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          alpha_cores: number
          avatar: string
          base_level: number
          bioenergia: number
          bioimplants: number
          biomoedas: number
          created_at: string
          cultivation_last_claim_at: string
          dna_samples: number
          game_friends: NonNullable<Json>
          game_preferences: NonNullable<Json>
          genetic_seeds: number
          highest_stage: number
          last_boss: number
          last_free_incubation: string | null
          last_seen_at: string | null
          mutation_crystals: number
          nickname: string
          pity: number
          referral_code: string
          referred_by: string | null
          selected_deck: number[]
          starter_journey: boolean
          telegram_first_name: string | null
          telegram_id: string | null
          telegram_language: string | null
          telegram_last_name: string | null
          telegram_photo_url: string | null
          telegram_username: string | null
          updated_at: string
          user_id: string
          welcome_pending: boolean
        }
        ComputedFields: never
        Insert: {
          alpha_cores?: number
          avatar?: string
          base_level?: number
          bioenergia?: number
          bioimplants?: number
          biomoedas?: number
          created_at?: string
          cultivation_last_claim_at?: string
          dna_samples?: number
          game_friends?: NonNullable<Json>
          game_preferences?: NonNullable<Json>
          genetic_seeds?: number
          highest_stage?: number
          last_boss?: number
          last_free_incubation?: string | null
          last_seen_at?: string | null
          mutation_crystals?: number
          nickname?: string
          pity?: number
          referral_code?: string
          referred_by?: string | null
          selected_deck?: number[]
          starter_journey?: boolean
          telegram_first_name?: string | null
          telegram_id?: string | null
          telegram_language?: string | null
          telegram_last_name?: string | null
          telegram_photo_url?: string | null
          telegram_username?: string | null
          updated_at?: string
          user_id: string
          welcome_pending?: boolean
        }
        Update: {
          alpha_cores?: number
          avatar?: string
          base_level?: number
          bioenergia?: number
          bioimplants?: number
          biomoedas?: number
          created_at?: string
          cultivation_last_claim_at?: string
          dna_samples?: number
          game_friends?: NonNullable<Json>
          game_preferences?: NonNullable<Json>
          genetic_seeds?: number
          highest_stage?: number
          last_boss?: number
          last_free_incubation?: string | null
          last_seen_at?: string | null
          mutation_crystals?: number
          nickname?: string
          pity?: number
          referral_code?: string
          referred_by?: string | null
          selected_deck?: number[]
          starter_journey?: boolean
          telegram_first_name?: string | null
          telegram_id?: string | null
          telegram_language?: string | null
          telegram_last_name?: string | null
          telegram_photo_url?: string | null
          telegram_username?: string | null
          updated_at?: string
          user_id?: string
          welcome_pending?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      starter_receipts: {
        Row: {
          granted_at: string
          owner: string
          telegram_id: number | null
          welcomed_at: string | null
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          owner: string
          telegram_id?: number | null
          welcomed_at?: string | null
        }
        Update: {
          granted_at?: string
          owner?: string
          telegram_id?: number | null
          welcomed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "starter_receipts_owner_fkey"
            columns: ["owner"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      telegram_announcements: {
        Row: {
          category: string
          created_at: string
          created_by: string
          id: string
          message: string
          scheduled_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          created_by: string
          id?: string
          message: string
          scheduled_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          id?: string
          message?: string
          scheduled_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      telegram_deliveries: {
        Row: {
          announcement_id: string | null
          completed_at: string | null
          id: string
          message: string
          reminder_key: string | null
          scheduled_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id?: string | null
          completed_at?: string | null
          id?: string
          message: string
          reminder_key?: string | null
          scheduled_at: string
          status?: string
          user_id: string
        }
        Update: {
          announcement_id?: string | null
          completed_at?: string | null
          id?: string
          message?: string
          reminder_key?: string | null
          scheduled_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_deliveries_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "telegram_announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "telegram_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      telegram_launches: {
        Row: {
          browser_key: string
          created_at: string
          proof: string
          telegram_id: string
        }
        ComputedFields: never
        Insert: {
          browser_key: string
          created_at?: string
          proof: string
          telegram_id: string
        }
        Update: {
          browser_key?: string
          created_at?: string
          proof?: string
          telegram_id?: string
        }
        Relationships: []
      }
      telegram_preferences: {
        Row: {
          announcements: boolean
          chat_id: string
          last_seen_at: string
          next_reminder_at: string
          reminders: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcements?: boolean
          chat_id: string
          last_seen_at?: string
          next_reminder_at?: string
          reminders?: boolean
          user_id: string
        }
        Update: {
          announcements?: boolean
          chat_id?: string
          last_seen_at?: string
          next_reminder_at?: string
          reminders?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telegram_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ton_accounts: {
        Row: {
          av: number
          ep: number
          held: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          av?: number
          ep?: number
          held?: number
          user_id: string
        }
        Update: {
          av?: number
          ep?: number
          held?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ton_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ton_events: {
        Row: {
          av: number
          created_at: string
          ep: number
          hash: string | null
          id: string
          kind: string
          nano: number
          ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          av?: number
          created_at?: string
          ep?: number
          hash?: string | null
          id?: string
          kind: string
          nano?: number
          ref: string
          user_id: string
        }
        Update: {
          av?: number
          created_at?: string
          ep?: number
          hash?: string | null
          id?: string
          kind?: string
          nano?: number
          ref?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ton_events_ref_fkey"
            columns: ["ref"]
            isOneToOne: false
            referencedRelation: "ton_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ton_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ton_orders: {
        Row: {
          address: string
          amount: number
          created_at: string
          hash: string | null
          id: string
          kind: string
          nano: number
          status: string
          treasury: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          amount: number
          created_at?: string
          hash?: string | null
          id: string
          kind: string
          nano: number
          status?: string
          treasury: string
          user_id: string
        }
        Update: {
          address?: string
          amount?: number
          created_at?: string
          hash?: string | null
          id?: string
          kind?: string
          nano?: number
          status?: string
          treasury?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ton_orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ton_withdrawal_requests: {
        Row: {
          address: string
          created_at: string
          ep: number
          fee_nano: number
          gross_nano: number
          id: string
          net_nano: number
          notification_started_at: string | null
          notification_status: string
          notification_token: string | null
          status: string
          telegram_message_id: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          ep: number
          fee_nano: number
          gross_nano: number
          id: string
          net_nano: number
          notification_started_at?: string | null
          notification_status?: string
          notification_token?: string | null
          status?: string
          telegram_message_id?: number | null
          user_id: string
        }
        Update: {
          address?: string
          created_at?: string
          ep?: number
          fee_nano?: number
          gross_nano?: number
          id?: string
          net_nano?: number
          notification_started_at?: string | null
          notification_status?: string
          notification_token?: string | null
          status?: string
          telegram_message_id?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ton_withdrawal_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verified_matches: {
        Row: {
          action_count: number
          boss: boolean
          created_at: string
          match_id: string
          reward: number
          stage: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_count: number
          boss?: boolean
          created_at?: string
          match_id: string
          reward: number
          stage: number
          user_id: string
        }
        Update: {
          action_count?: number
          boss?: boolean
          created_at?: string
          match_id?: string
          reward?: number
          stage?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verified_matches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      bloom_duration: {
        Row: {
          activity_date: string | null
          seconds: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      bloom_participation: {
        Row: {
          action: string | null
          activity_date: string | null
          players: number | null
          xp: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      bloom_retention: {
        Row: {
          casual: boolean | null
          d: string | null
          n: number | null
          players: number | null
          retention: number | null
          returning_players: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      alliance: { Args: { op: string; u: string; v: Json }; Returns: Json }
      alliance_join: {
        Args: { invitation: string; tg: string; u: string }
        Returns: Json
      }
      bloom_combat_round: {
        Args: { b: Json; capacity: number; choice: number; remaining: number }
        Returns: Json
      }
      bloom_explore: {
        Args: { op: string; req: string; u: string; v: Json }
        Returns: Json
      }
      bloom_pulse: { Args: { u: string }; Returns: boolean }
      bloom_tower_today: { Args: { u: string }; Returns: number }
      christmas_collection: { Args: { u: string }; Returns: Json }
      claim_cultivation: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_telegram_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          chat_id: string
          id: string
          message: string
        }[]
      }
      claim_telegram_launch: {
        Args: { p_browser: string; p_proof: string; p_telegram: string }
        Returns: boolean
      }
      claim_withdrawal_notice: {
        Args: { req: string; token: string; u: string }
        Returns: Json
      }
      community_mission: {
        Args: { op: string; tg: string; u: string }
        Returns: Json
      }
      deposit_victory_receipt: {
        Args: { ref: string; u: string }
        Returns: Json
      }
      elemental_action: {
        Args: {
          p_action: string
          p_amount?: number
          p_free?: boolean
          p_ids: string[]
          p_request: string
        }
        Returns: Json
      }
      equip_bioimplant: { Args: { p_collection_id: string }; Returns: Json }
      flower_sync: { Args: { u: string }; Returns: Json }
      garden_identity: { Args: { a?: string; n?: string }; Returns: Json }
      genesis: {
        Args: {
          p_action: string
          p_count: number
          p_request: string
          p_slot: number
        }
        Returns: Json
      }
      get_genetic_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar: string
          highest_stage: number
          last_boss: number
          nickname: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hybrid_lab: {
        Args: { p_a: number; p_action: string; p_b: number; p_base: number }
        Returns: Json
      }
      incubate_genetic: {
        Args: { p_amount: number; p_free?: boolean }
        Returns: Json
      }
      manual_ton_withdrawal: {
        Args: { amount: number; destination: string; req: string; u: string }
        Returns: Json
      }
      metamorphose_genetic: { Args: { p_collection_id: string }; Returns: Json }
      mutant_collection: {
        Args: {
          action: string
          position_id: number
          price: number
          rarity: number
          ref: string
          spec: Json
          u: string
        }
        Returns: Json
      }
      purchase_resource: { Args: { p_item: string }; Returns: Json }
      queue_telegram_announcement: {
        Args: { p_category: string; p_message: string; p_schedule: string }
        Returns: string
      }
      queue_telegram_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      record_cloud_match: {
        Args: {
          actions: number
          k: number
          ref: string
          s: number
          u: string
          won: boolean
        }
        Returns: Json
      }
      record_verified_victory: {
        Args: { p_action_count: number; p_match_id: string; p_stage: number }
        Returns: Json
      }
      save_game_preferences: {
        Args: { p_friends: Json; p_preferences: Json }
        Returns: Json
      }
      ton_finance: {
        Args: { op: string; req: string; u: string; v: Json }
        Returns: Json
      }
      touch_player: { Args: Record<PropertyKey, never>; Returns: undefined }
      update_game_deck: { Args: { p_deck: number[] }; Returns: Json }
      update_game_identity: {
        Args: { p_avatar: string; p_nickname: string }
        Returns: Json
      }
      upgrade_base: { Args: Record<PropertyKey, never>; Returns: Json }
      welcome_guardians: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
