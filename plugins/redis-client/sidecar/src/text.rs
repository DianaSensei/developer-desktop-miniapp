// Redis keys and values are bytes; the UI works with strings. This carries one
// in the other without loss: text stays as it is, and each byte that is not
// part of valid UTF-8 becomes one character of a private Unicode range
// (U+F780 for 0x80 up to U+F7FF for 0xFF). `to_bytes` undoes it exactly, so a
// key can be opened, renamed or deleted by the string shown for it. The UI
// writes these characters as `\x80` (visibleText in ui/text.ts).

const BASE: u32 = 0xF700;

fn is_escape(c: char) -> bool {
    (0xF780..=0xF7FF).contains(&(c as u32))
}

fn escape(out: &mut String, bytes: &[u8]) {
    out.extend(bytes.iter().filter_map(|b| char::from_u32(BASE + u32::from(*b))));
}

pub fn to_text(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len());
    for chunk in bytes.utf8_chunks() {
        for c in chunk.valid().chars() {
            if is_escape(c) {
                // The range itself, or it would come back as a single byte.
                escape(&mut out, c.encode_utf8(&mut [0; 4]).as_bytes());
            } else {
                out.push(c);
            }
        }
        escape(&mut out, chunk.invalid());
    }
    out
}

pub fn to_bytes(text: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(text.len());
    for c in text.chars() {
        if is_escape(c) {
            out.push((c as u32 - BASE) as u8);
        } else {
            out.extend_from_slice(c.encode_utf8(&mut [0; 4]).as_bytes());
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_is_left_alone() {
        for s in ["", "user:1", "khoá 🔑", "a\0b\n"] {
            assert_eq!(to_text(s.as_bytes()), s);
            assert_eq!(to_bytes(s), s.as_bytes());
        }
    }

    #[test]
    fn any_bytes_come_back_the_same() {
        // A Java-serialized key, a cut character, and the range itself.
        for bytes in [&b"\xac\xed\x00\x05t\x00\x03abc"[..], b"\xe1\xba", "\u{F780}x".as_bytes(), &(0..=255).collect::<Vec<u8>>()] {
            assert_eq!(to_bytes(&to_text(bytes)), bytes);
        }
        assert_eq!(to_text(b"\xacx"), "\u{F7AC}x");
    }

    #[test]
    fn different_keys_never_look_the_same() {
        assert_ne!(to_text(b"\x80"), to_text("\u{F780}".as_bytes()));
        assert_ne!(to_text(b"\x80"), to_text(b"\x81"));
    }
}
