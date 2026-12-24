// Writes connections.json: whole or not at all, and for this user only.

use std::io::Write;
use std::path::Path;

/// `path` holds either the old or the new contents in full, whatever happens in
/// between: they go to a file next to it, which is flushed to disk and then
/// renamed over it. A temporary file left by a crash is overwritten here too,
/// so an old password does not stay behind in it.
pub fn replace(path: &Path, contents: &str) -> std::io::Result<()> {
    let tmp = path.with_extension("json.tmp");
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    let mut file = options.open(&tmp)?;
    #[cfg(unix)]
    {
        // A temporary file left by an earlier version. Some filesystems refuse
        // chmod, which is no reason not to save.
        use std::os::unix::fs::PermissionsExt;
        let _ = file.set_permissions(std::fs::Permissions::from_mode(0o600));
    }
    file.write_all(contents.as_bytes())?;
    file.sync_all()?;
    drop(file);
    std::fs::rename(&tmp, path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_whole_file_is_swapped_and_no_temporary_one_stays() {
        let dir = std::env::temp_dir().join(format!("devtool-private-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("connections.json");
        std::fs::write(&path, "readable by all").unwrap();
        std::fs::write(dir.join("connections.json.tmp"), "left by a crash, and longer").unwrap();
        replace(&path, "new").unwrap();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), "new");
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(std::fs::metadata(&path).unwrap().permissions().mode() & 0o777, 0o600);
        }
        let _ = std::fs::remove_dir_all(&dir);
    }
}
