//! The system's own login store: Credential Manager on Windows, Keychain on a Mac.
use serde_json::Value;

const TROUBLE: &str = "Could not reach the Wayfarer login on this computer.";

pub fn remember(key: &str, login: &Value) -> Result<(), String> {
    vault::save(key, &mut login.to_string().into_bytes()).map_err(|()| TROUBLE.into())
}

/// Null when there is none.
pub fn recall(key: &str) -> Result<Value, String> {
    let bytes = vault::load(key).map_err(|()| TROUBLE)?;
    bytes.map_or(Ok(Value::Null), |b| serde_json::from_slice(&b).map_err(|_| TROUBLE.into()))
}

pub fn forget(key: &str) -> Result<(), String> {
    vault::remove(key).map_err(|()| TROUBLE.into())
}

#[cfg(windows)]
mod vault {
    use windows_sys::Win32::Security::Credentials::*;
    use windows_sys::Win32::Foundation::{GetLastError, ERROR_NOT_FOUND};

    fn target(key: &str) -> Vec<u16> {
        key.encode_utf16().chain(Some(0)).collect()
    }

    pub fn save(key: &str, data: &mut [u8]) -> Result<(), ()> {
        let mut name = target(key);
        let credential = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: name.as_mut_ptr(),
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            CredentialBlobSize: data.len().try_into().map_err(|_| ())?,
            CredentialBlob: data.as_mut_ptr(),
            ..Default::default()
        };
        // Both buffers live through the synchronous copy by Credential Manager.
        unsafe { (CredWriteW(&credential, 0) != 0).then_some(()).ok_or(()) }
    }

    pub fn load(key: &str) -> Result<Option<Vec<u8>>, ()> {
        let mut ptr = std::ptr::null_mut();
        // The returned blob belongs to Credential Manager until CredFree.
        unsafe {
            if CredReadW(target(key).as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
                return if GetLastError() == ERROR_NOT_FOUND { Ok(None) } else { Err(()) };
            }
            let cred = &*ptr;
            let bytes = if cred.CredentialBlob.is_null() {
                Err(())
            } else {
                Ok(Some(std::slice::from_raw_parts(cred.CredentialBlob, cred.CredentialBlobSize as usize).to_vec()))
            };
            CredFree(ptr.cast());
            bytes
        }
    }

    pub fn remove(key: &str) -> Result<(), ()> {
        let name = target(key);
        unsafe {
            (CredDeleteW(name.as_ptr(), CRED_TYPE_GENERIC, 0) != 0 || GetLastError() == ERROR_NOT_FOUND)
                .then_some(()).ok_or(())
        }
    }
}

#[cfg(target_os = "macos")]
mod vault {
    use security_framework::passwords::{delete_generic_password, get_generic_password, set_generic_password};
    const SERVICE: &str = "Gamemaster Wayfarer";
    const MISSING: i32 = -25300;

    pub fn save(key: &str, data: &mut [u8]) -> Result<(), ()> {
        set_generic_password(SERVICE, key, data).map_err(|_| ())
    }
    pub fn load(key: &str) -> Result<Option<Vec<u8>>, ()> {
        match get_generic_password(SERVICE, key) {
            Ok(bytes) => Ok(Some(bytes)),
            Err(e) if e.code() == MISSING => Ok(None),
            Err(_) => Err(()),
        }
    }
    pub fn remove(key: &str) -> Result<(), ()> {
        match delete_generic_password(SERVICE, key) {
            Ok(()) => Ok(()),
            Err(e) if e.code() == MISSING => Ok(()),
            Err(_) => Err(()),
        }
    }
}

#[cfg(not(any(windows, target_os = "macos")))]
mod vault {
    pub fn save(_: &str, _: &mut [u8]) -> Result<(), ()> { Err(()) }
    pub fn load(_: &str) -> Result<Option<Vec<u8>>, ()> { Ok(None) }
    pub fn remove(_: &str) -> Result<(), ()> { Ok(()) }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    #[test]
    fn device_login_round_trip() {
        let key = format!("Gamemaster.Wayfarer.test.{}", uuid::Uuid::new_v4());
        let login = serde_json::json!({"id":"test", "token":"dummy"});
        assert_eq!(recall(&key).unwrap(), Value::Null);
        remember(&key, &login).unwrap();
        let result = recall(&key);
        forget(&key).unwrap();
        assert_eq!(result.unwrap(), login);
        assert_eq!(recall(&key).unwrap(), Value::Null);
        forget(&key).unwrap();
    }
}
