import com.kodee.lights.BluetoothNames;
public final class BluetoothNamesTest {
    public static void main(String[] args){String[][] names={{"Govee_H6176_1234","H6176"},{"ihoment_H6005_664B","H6005"},{"Minger_H6127_1234","H6127"},{"GBK_H60B0_1234","H60B0"},{"GVH5075_1234","H5075"},{"Govee_NEW_MODEL",""}};for(String[] test:names)if(!BluetoothNames.govee(test[0])||!test[1].equals(BluetoothNames.model(test[0])))throw new AssertionError("Missed advertisement: "+test[0]);for(String name:new String[]{"OtherBrand_H6176","My phone","not_Govee_H6176",""})if(BluetoothNames.govee(name))throw new AssertionError("Unrelated advertisement accepted");System.out.println("Bluetooth name matching passed 10 cases. Radio discovery remains unverified on a physical phone.");}
}
