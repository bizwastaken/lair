//! Only an opaque lookup key travels with the campaign. Credentials stay on this device.
use serde_json::{json, Value};

pub fn access(key: &str, action: &str, params: &Value) -> Result<Value, String> {
    let result = match action {
        "remember" => {
            let token = params["token"].as_str().filter(|s| !s.is_empty()).ok_or("Missing login")?;
            let id = params["id"].as_str().ok_or("Missing campaign")?;
            let mut bytes = json!({"token": token, "id": id}).to_string().into_bytes();
            vault::save(key, &mut bytes).map(|_| json!({}))
        }
        "recall" => vault::load(key).and_then(|bytes| match bytes {
            Some(data) => serde_json::from_slice(&data).map_err(|_| ()),
            None => Ok(json!({})),
        }),
        "forget" => vault::remove(key).map(|_| json!({})),
        _ => Err(()),
    };
    result.map_err(|()| "Could not access the Wayfarer login on this device.".to_owned())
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
        let data = json!({"id":"test", "token":"dummy"});
        assert_eq!(access(&key, "recall", &data).unwrap(), json!({}));
        access(&key, "remember", &data).unwrap();
        let result = access(&key, "recall", &data);
        access(&key, "forget", &data).unwrap();
        assert_eq!(result.unwrap(), data);
        assert_eq!(access(&key, "recall", &data).unwrap(), json!({}));
    }
}
