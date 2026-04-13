import type { SupabaseClient } from "@supabase/supabase-js"
import type { ScreenshotStorage } from "@launchpad/shared"

const BUCKET = "screenshots"
const SIGNED_URL_TTL = 3600 // 1 hour

export class SupabaseScreenshotStorage implements ScreenshotStorage {
  constructor(
    private supabase: SupabaseClient,
    private userId: string,
  ) {}

  private pathFor(id: string): string {
    return `${this.userId}/${id}.jpg`
  }

  async save(id: string, dataUrl: string): Promise<void> {
    // Convert data URL → Blob for upload
    const base64 = dataUrl.split(",")[1]
    const binaryStr = atob(base64)
    const bytes = new Uint8Array(binaryStr.length)
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i)
    }
    const blob = new Blob([bytes], { type: "image/jpeg" })

    const { error } = await this.supabase.storage
      .from(BUCKET)
      .upload(this.pathFor(id), blob, {
        contentType: "image/jpeg",
        upsert: false,
      })

    if (error) throw new Error(`Screenshot upload failed: ${error.message}`)
  }

  async get(id: string): Promise<string | null> {
    const { data, error } = await this.supabase.storage
      .from(BUCKET)
      .createSignedUrl(this.pathFor(id), SIGNED_URL_TTL)

    if (error || !data?.signedUrl) return null
    return data.signedUrl
  }

  async delete(id: string): Promise<void> {
    const { error } = await this.supabase.storage
      .from(BUCKET)
      .remove([this.pathFor(id)])

    // Swallow "not found" — delete is idempotent
    if (error && !error.message.includes("not found")) {
      throw new Error(`Screenshot delete failed: ${error.message}`)
    }
  }

  async getUsage(): Promise<{ count: number; estimatedBytes: number }> {
    const { data, error } = await this.supabase.storage
      .from(BUCKET)
      .list(this.userId, { limit: 1000 })

    if (error || !data) return { count: 0, estimatedBytes: 0 }

    const estimatedBytes = data.reduce(
      (acc, file) => acc + ((file.metadata as Record<string, number>)?.size ?? 0),
      0,
    )
    return { count: data.length, estimatedBytes }
  }
}
