"use client"


import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"


import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Users, FolderPlus, Folder, Trash2, Building2 } from "lucide-react"
import { FormCollaboration } from "./FormCollaboration"

interface SharedFolder {
  id: string
  name: string
  color: string
  formCount: number
}

const DEFAULT_FOLDERS: SharedFolder[] = []

export function TeamWorkspaceModal({ userId, forms }: { userId: string; forms: { id: string; title: string }[] }) {
  const foldersKey = `formsetu_workspace_folders:${userId}`
  const [open, setOpen] = React.useState(false)
  const [folders, setFolders] = React.useState<SharedFolder[]>(DEFAULT_FOLDERS)

  // New folder state
  const [newFolderName, setNewFolderName] = React.useState("")

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) return
    try {
      const savedFolders = localStorage.getItem(foldersKey)
      setFolders(savedFolders ? JSON.parse(savedFolders) : DEFAULT_FOLDERS)
    } catch {}
  }

  const saveFolders = (updated: SharedFolder[]) => {
    setFolders(updated)
    try {
      localStorage.setItem(foldersKey, JSON.stringify(updated))
    } catch {}
  }

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFolderName.trim()) return

    const colors = ["bg-indigo-500", "bg-pink-500", "bg-amber-500", "bg-cyan-500", "bg-teal-500"]
    const randomColor = colors[Math.floor(Math.random() * colors.length)]

    const newFolder: SharedFolder = {
      id: crypto.randomUUID(),
      name: newFolderName.trim(),
      color: randomColor,
      formCount: 0,
    }

    const updated = [...folders, newFolder]
    saveFolders(updated)
    setNewFolderName("")
  }

  const handleRemoveFolder = (id: string) => {
    const updated = folders.filter((f) => f.id !== id)
    saveFolders(updated)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 text-sm">
          <Users className="w-4 h-4 text-primary" />
          <span>Team Workspace</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold">Team Workspace</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Manage access to individual forms. Folders stay in this browser.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs defaultValue="members" className="space-y-4 pt-2">
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="members" className="gap-2">
              <Users className="w-4 h-4" />
              <span>Form collaboration</span>
            </TabsTrigger>
            <TabsTrigger value="folders" className="gap-2">
              <Folder className="w-4 h-4" />
              <span>Local Folders ({folders.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="members">
            {open && <FormCollaboration forms={forms} />}
          </TabsContent>

          {/* TAB 2: SHARED FOLDERS */}
          <TabsContent value="folders" className="space-y-4">
            {/* Create Folder Form */}
            <form onSubmit={handleCreateFolder} className="flex gap-2">
              <Input
                placeholder="New folder name (e.g. Campus Drive 2026)"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
                className="text-xs"
              />
              <Button type="submit" size="sm" className="gap-1.5 font-semibold shrink-0">
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Create Folder</span>
              </Button>
            </form>

            {/* Folder Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {folders.map((f) => (
                <div
                  key={f.id}
                  className="p-4 rounded-xl border border-border bg-card flex items-center justify-between gap-3 shadow-2xs hover:border-primary/50 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${f.color}`} />
                    <div>
                      <h5 className="font-semibold text-foreground text-sm">{f.name}</h5>
                      <p className="text-[11px] text-muted-foreground">{f.formCount} shared forms</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFolder(f.id)}
                    className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition"
                    title="Delete folder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
