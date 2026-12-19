package app.sakhi.cycle;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Fingerprint / face unlock.
 *
 * The PIN is encrypted with an AES key that lives in the Android Keystore and can only be used
 * right after a successful strong biometric check. Enrolling a new fingerprint invalidates the key,
 * so the PIN is needed again. The encrypted PIN stays in app-private storage on this phone.
 */
@CapacitorPlugin(name = "SakhiBiometric")
public class BiometricPlugin extends Plugin {
    private static final String KEY_ALIAS = "sakhi_bio_key";
    private static final String PREFS = "sakhi_bio";
    private static final int AUTH = BiometricManager.Authenticators.BIOMETRIC_STRONG;

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void status(PluginCall call) {
        int can = BiometricManager.from(getContext()).canAuthenticate(AUTH);
        JSObject r = new JSObject();
        r.put("available", can == BiometricManager.BIOMETRIC_SUCCESS);
        r.put("enrolled", can != BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED);
        r.put("enabled", prefs().contains("ct"));
        call.resolve(r);
    }

    @PluginMethod
    public void enable(PluginCall call) {
        String secret = call.getString("secret");
        if (secret == null || secret.isEmpty()) { call.reject("No secret"); return; }
        try {
            deleteKey();
            SecretKey key = createKey();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key);
            prompt(call, cipher, call.getString("title", "Turn on fingerprint unlock"), (c) -> {
                byte[] ct = c.doFinal(secret.getBytes(StandardCharsets.UTF_8));
                prefs().edit()
                    .putString("iv", Base64.encodeToString(c.getIV(), Base64.NO_WRAP))
                    .putString("ct", Base64.encodeToString(ct, Base64.NO_WRAP))
                    .apply();
                call.resolve();
            });
        } catch (Exception e) {
            call.reject("Could not set up fingerprint unlock", e);
        }
    }

    @PluginMethod
    public void unlock(PluginCall call) {
        String iv = prefs().getString("iv", null);
        String ct = prefs().getString("ct", null);
        if (iv == null || ct == null) { call.reject("Not enabled", "NOT_ENABLED"); return; }
        try {
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            SecretKey key = (SecretKey) ks.getKey(KEY_ALIAS, null);
            if (key == null) { clear(); call.reject("Key missing", "INVALIDATED"); return; }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)));
            prompt(call, cipher, call.getString("title", "Unlock Sakhi"), (c) -> {
                byte[] pt = c.doFinal(Base64.decode(ct, Base64.NO_WRAP));
                JSObject r = new JSObject();
                r.put("secret", new String(pt, StandardCharsets.UTF_8));
                call.resolve(r);
            });
        } catch (KeyPermanentlyInvalidatedException e) {
            clear();
            call.reject("A new fingerprint was added. Use your PIN, then turn fingerprint unlock on again.", "INVALIDATED");
        } catch (Exception e) {
            call.reject("Fingerprint unlock failed", e);
        }
    }

    @PluginMethod
    public void disable(PluginCall call) {
        clear();
        call.resolve();
    }

    private void clear() {
        prefs().edit().clear().apply();
        try { deleteKey(); } catch (Exception ignored) { }
    }

    private interface Done { void run(Cipher c) throws Exception; }

    private void prompt(PluginCall call, Cipher cipher, String title, Done done) {
        getActivity().runOnUiThread(() -> {
            BiometricPrompt bp = new BiometricPrompt(getActivity(), ContextCompat.getMainExecutor(getContext()),
                new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                        try {
                            BiometricPrompt.CryptoObject co = result.getCryptoObject();
                            done.run(co != null && co.getCipher() != null ? co.getCipher() : cipher);
                        } catch (Exception e) {
                            call.reject("Fingerprint unlock failed", e);
                        }
                    }

                    @Override
                    public void onAuthenticationError(int code, @NonNull CharSequence msg) {
                        boolean cancelled = code == BiometricPrompt.ERROR_USER_CANCELED
                            || code == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                            || code == BiometricPrompt.ERROR_CANCELED;
                        call.reject(msg.toString(), cancelled ? "CANCELLED" : "ERROR");
                    }
                });
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle("Use your fingerprint or face")
                .setNegativeButtonText("Use PIN")
                .setAllowedAuthenticators(AUTH)
                .build();
            bp.authenticate(info, new BiometricPrompt.CryptoObject(cipher));
        });
    }

    private SecretKey createKey() throws Exception {
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
        kg.init(b.build());
        return kg.generateKey();
    }

    private void deleteKey() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) ks.deleteEntry(KEY_ALIAS);
    }
}
