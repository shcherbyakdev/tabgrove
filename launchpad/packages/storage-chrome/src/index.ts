import type { StorageAdapter, Item, Space, UserPreferences, StorageUsage } from "@launchpad/shared"
import { DEFAULT_USER, STORAGE_LIMIT_BYTES } from "@launchpad/shared"

const KEYS = {
  items: "launchpad_items",
  spaces: "launchpad_spaces",
  user: "launchpad_user",
} as const

export class ChromeStorageAdapter implements StorageAdapter {
  private _skipNextChange = false

  async getItems(): Promise<Item[]> {
    const result = await chrome.storage.sync.get([KEYS.items])
    return (result[KEYS.items] as Item[]) ?? []
  }

  async setItems(items: Item[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.items]: items })
  }

  async getSpaces(): Promise<Space[]> {
    const result = await chrome.storage.sync.get([KEYS.spaces])
    return (result[KEYS.spaces] as Space[]) ?? []
  }

  async setSpaces(spaces: Space[]): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.spaces]: spaces })
  }

  async getUser(): Promise<UserPreferences> {
    const result = await chrome.storage.sync.get([KEYS.user])
    return (result[KEYS.user] as UserPreferences) ?? { ...DEFAULT_USER }
  }

  async setUser(user: UserPreferences): Promise<void> {
    await chrome.storage.sync.set({ [KEYS.user]: user })
  }

  async upsertItem(item: Item): Promise<void> {
    const items = await this.getItems()
    const index = items.findIndex((i) => i.id === item.id)
    if (index >= 0) {
      items[index] = item
    } else {
      items.push(item)
    }
    await this.setItems(items)
  }

  async deleteItem(id: string): Promise<void> {
    const items = await this.getItems()
    await this.setItems(items.filter((i) => i.id !== id))
  }

  async upsertSpace(space: Space): Promise<void> {
    const spaces = await this.getSpaces()
    const index = spaces.findIndex((s) => s.id === space.id)
    if (index >= 0) {
      spaces[index] = space
    } else {
      spaces.push(space)
    }
    await this.setSpaces(spaces)
  }

  async deleteSpace(id: string): Promise<void> {
    const spaces = await this.getSpaces()
    await this.setSpaces(spaces.filter((s) => s.id !== id))
  }

  async getStorageUsage(): Promise<StorageUsage> {
    const bytes = await chrome.storage.sync.getBytesInUse()
    return { bytes, limit: STORAGE_LIMIT_BYTES }
  }

  /** Write to cache without triggering onChanged listener */
  async writeCacheOnly(data: { items?: Item[]; spaces?: Space[]; user?: UserPreferences }): Promise<void> {
    this._skipNextChange = true
    const payload: Record<string, unknown> = {}
    if (data.items) payload[KEYS.items] = data.items
    if (data.spaces) payload[KEYS.spaces] = data.spaces
    if (data.user) payload[KEYS.user] = data.user
    await chrome.storage.sync.set(payload)
  }

  onChanged(callback: () => void): () => void {
    const listener = () => {
      if (this._skipNextChange) {
        this._skipNextChange = false
        return
      }
      callback()
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }
}
