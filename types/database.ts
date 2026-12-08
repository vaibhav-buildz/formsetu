export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      [key: string]: {
        Row: Record<string, Json | undefined>
        Insert: Record<string, Json | undefined>
        Update: Record<string, Json | undefined>
        Relationships: { foreignKeyName: string; columns: string[]; referencedRelation: string; referencedColumns: string[] }[]
      }
    }
  }
}
