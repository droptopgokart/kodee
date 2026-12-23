package com.kodee.lights;

import java.util.regex.*;

/** Read-only advertised-name matching; no private advertisement decoding. */
public final class BluetoothNames {
    public static boolean govee(String name){return name!=null&&Pattern.compile("^(govee_|ihoment_|minger_|gbk_|gvh)",Pattern.CASE_INSENSITIVE).matcher(name).find();}
    public static String model(String name){if(name==null)return "";Matcher match=Pattern.compile("H[A-Z0-9]{4}(?=_|$)",Pattern.CASE_INSENSITIVE).matcher(name);return match.find()?match.group().toUpperCase(java.util.Locale.ROOT):"";}
}
