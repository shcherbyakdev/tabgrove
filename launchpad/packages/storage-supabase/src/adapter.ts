import type { SupabaseClient, RealtimeChannel } from "@supabase/supabase-js"
import type { StorageAdapter, Item, Space, UserPreferences, StorageUsage } from "@launchpad/shared"
import { rowToItem, rowToSpace, rowToUserPreferences, itemToRow, spaceToRow } from "./mappers"
import type { ItemRow, SpaceRow, ProfileRow } from "./mappers"

export class SupabaseStorageAdapter implements StorageAdapter {
  private channel: RealtimeChannel | null = null

  constructor(
    private supabase: SupabaseClient,
    private userId: string,
  ) {}

  async getItems(): Promise<Item[]> {
    const { data, error } = await this.supabase
      .from("items")
      .select("*")
      .eq("user_id", this.userId)
      .order("sort_order")
    if (error) throw error
    return (data as ItemRow[]).map(rowToItem)
  }

  async getSpaces(): Promise<Space[]> {
    const { data, error } = await this.supabase
      .from("spaces")
      .select("*")
      .eq("user_id", this.userId)
      .order("sort_order")
    if (error) throw error
    return (data as SpaceRow[]).map(rowToSpace)
  }

  async getUser(): Promise<UserPreferences> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("*")
      .eq("id", this.userId)
      .single()
    if (error) throw error
    return rowToUserPreferences(data as ProfileRow)
  }

  async setItems(items: Item[]): Promise<void> {
    const rows = items.map((item) => itemToRow(item, this.userId))
    const { error } = await this.supabase.from("items").upsert(rows)
    if (error) throw error
  }

  async setSpaces(spaces: Space[]): Promise<void> {
    const rows = spaces.map((space) => spaceToRow(space, this.userId))
    const { error } = await this.supabase.from("spaces").upsert(rows)
    if (error) throw error
  }

  async setUser(user: UserPreferences): Promise<void> {
    const { error } = await this.supabase
      .from("profiles")
      .update({ name: user.name ?? null, theme: user.theme })
      .eq("id", this.userId)
    if (error) throw error
  }

  async upsertItem(item: Item): Promise<void> {
    const row = itemToRow(item, this.userId)
    const { error } = await this.supabase.from("items").upsert(row)
    if (error) throw error
  }

  async deleteItem(id: string): Promise<void> {
    const { error } = await this.supabase
      .from("items")
      .delete()
      .eq("id", id)
      .eq("user_id", this.userId)
    if (error) throw error
  }

  async upsertSpace(space: Space): Promise<void> {
    const row = spaceToRow(space, this.userId)
    const { error } = await this.supabase.from("spaces").upsert(row)
    if (error) throw error
  }

  async deleteSpace(id: string, inboxId?: string): Promise<void> {
    if (inboxId) {
      // Atomic reassign + delete via server-side RPC
      const { error } = await this.supabase.rpc("delete_space_with_reassign", {
        p_space_id: id,
        p_inbox_id: inboxId,
      })
      if (error) throw error
    } else {
      const { error } = await this.supabase
        .from("spaces")
        .delete()
        .eq("id", id)
        .eq("user_id", this.userId)
      if (error) throw error
    }
  }

  async getStorageUsage(): Promise<StorageUsage> {
    const { count, error } = await this.supabase
      .from("items")
      .select("*", { count: "exact", head: true })
      .eq("user_id", this.userId)
    if (error) throw error
    return { itemCount: count ?? 0 }
  }

  async getUserTier(): Promise<"free" | "paid"> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("tier")
      .eq("id", this.userId)
      .single()
    if (error || !data) return "free"
    return data.tier === "paid" ? "paid" : "free"
  }

  onChanged(callback: () => void): () => void {
    try {
      this.channel = this.supabase
        .channel(`launchpad-${this.userId}-${Date.now()}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "items", filter: `user_id=eq.${this.userId}` },
          () => callback()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "spaces", filter: `user_id=eq.${this.userId}` },
          () => callback()
        )
        .on(
          // profiles uses `id` as the user reference, not `user_id`
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${this.userId}` },
          () => callback()
        )
        .subscribe()
    } catch (err) {
      // Realtime is nice-to-have — primary sync is hydrate-on-focus
      console.warn("[Launchpad] Realtime subscription failed, using pull-based sync:", err)
    }

    return () => {
      if (this.channel) {
        try {
          this.supabase.removeChannel(this.channel)
        } catch {
          // Best-effort cleanup
        }
        this.channel = null
      }
    }
  }
}
