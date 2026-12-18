// File System Access API parts that TypeScript's DOM lib does not declare yet.
interface FileSystemHandlePermissionDescriptor {
  mode?: 'read' | 'readwrite';
}
interface FileSystemHandle {
  queryPermission(d?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
  requestPermission(d?: FileSystemHandlePermissionDescriptor): Promise<PermissionState>;
}
interface Window {
  showDirectoryPicker?(options?: { mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
}
/** true in the hosted build (dist-hosted/), false in the standalone one (dist/); set by scripts/build.mjs. */
declare const HOSTED: boolean;
/** the release this build is (`v1.2.3`), or '' for a dev build; set by scripts/build.mjs (feature 005). */
declare const VERSION: string;
