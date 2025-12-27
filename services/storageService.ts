
import { SavedProject } from "../types";

const DB_NAME = "ThesignArchitectDB";
const STORE_NAME = "projects";
const DB_VERSION = 1;

// In-memory fallback if storage is denied
const memoryStore: Record<string, SavedProject> = {};
let activeProjectId: string | null = null;

export class StorageService {
  private static isStorageAvailable(): boolean {
    try {
      const test = "__storage_test__";
      window.localStorage.setItem(test, test);
      window.localStorage.removeItem(test);
      return true;
    } catch (e) {
      return false;
    }
  }

  private static async openDB(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return null;
    
    return new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  static async saveProject(project: SavedProject): Promise<void> {
    memoryStore[project.id] = project;
    
    const db = await this.openDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put(project);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  static async getAllProjects(): Promise<SavedProject[]> {
    const db = await this.openDB();
    if (!db) {
      return Object.values(memoryStore).sort((a, b) => 
        new Date(b.date).getTime() - new Date(a.date).getTime()
      );
    }

    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(STORE_NAME, "readonly");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();
        request.onsuccess = () => {
          const projects = (request.result as SavedProject[]).sort((a, b) => 
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          resolve(projects);
        };
        request.onerror = () => resolve(Object.values(memoryStore));
      } catch (e) {
        resolve(Object.values(memoryStore));
      }
    });
  }

  static async deleteProject(id: string): Promise<void> {
    delete memoryStore[id];
    
    const db = await this.openDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const transaction = db.transaction(STORE_NAME, "readwrite");
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  static async getActiveProject(): Promise<SavedProject | null> {
    const id = this.getActiveProjectId();
    if (!id) return null;
    const projects = await this.getAllProjects();
    return projects.find(p => p.id === id) || memoryStore[id] || null;
  }

  static setActiveProjectId(id: string | null) {
    activeProjectId = id;
    if (this.isStorageAvailable() && id) {
      try {
        localStorage.setItem('thesign_active_id', id);
      } catch (e) {}
    } else if (this.isStorageAvailable() && !id) {
      try {
        localStorage.removeItem('thesign_active_id');
      } catch (e) {}
    }
  }

  static getActiveProjectId(): string | null {
    if (activeProjectId) return activeProjectId;
    if (this.isStorageAvailable()) {
      try {
        return localStorage.getItem('thesign_active_id');
      } catch (e) {
        return null;
      }
    }
    return null;
  }
}
