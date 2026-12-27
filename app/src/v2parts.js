// Version 2: group order, GPS group, corrected module pin names, favourites. Existing parts are never renamed or removed,
// and pins are only renamed in place or added at the end, so saved circuits keep working.
{
const names = ['boards', 'sensors', 'transistors', 'displays', 'power', 'switches', 'diodes', 'passive', 'motors', 'radio', 'gps', 'analog', 'logic'];
CATS.push(['gps', 'GPS modules']); CATS.sort((a, b) => names.indexOf(a[0]) - names.indexOf(b[0]));
const gps = (list, lo, hi, pins = 'VCC GND TX RX') => { for (const n of list.split(',')) { add('gps', n, 'module', pins, { pwr: 'VCC', vcc: [lo, hi], ma: 50, out: { TX: 'd' } }, 'mod'); BYID[n].cat = 'gps'; } };
gps('NEO-6M GPS,NEO-7M GPS,NEO-8M GPS,NEO-M9N GPS,BN-220 GPS,BN-880 GPS,L76 GPS,ATGM336H GPS', 3, 5.5);      // already there, moved
gps('NEO-M8N GPS,BN-180 GPS,BN-280 GPS,Quectel L76K GPS,PA1010D GPS,Adafruit Ultimate GPS MTK3339', 3, 5.5);
gps('Quectel L80 GPS,Quectel L86 GPS', 3, 4.3); gps('ZED-F9P RTK GPS,SAM-M8Q GPS', 2.7, 3.6);
const pins = (name, list) => { const d = BYID[name]; if (!d) return; const l = list.split(' '); if (l.length < d.pins.length) throw Error('pins ' + name); d.pins = l; const out = {}; for (const k in d.p.out) if (l.includes(k)) out[k] = d.p.out[k]; d.p = { ...d.p, out }; };
for (const n of ['CH340 USB serial', 'CP2102 USB serial', 'FT232RL USB serial', 'PL2303 USB serial', 'MAX3232 module', 'SN65HVD230 CAN']) pins(n, 'VCC GND TXD RXD');
pins('MicroSD card module', 'VCC GND CS SCK MOSI MISO'); pins('SD card shield', 'VCC GND CS SCK MOSI MISO');
pins('MAX485 module', 'VCC GND DI RO DE RE A B'); pins('DS1302 clock', 'VCC GND CLK DAT RST'); pins('W25Q32 flash board', 'VCC GND CS CLK DI DO');
pins('AD9833 signal generator', 'VCC GND SCLK SDATA FSYNC'); pins('AD9850 DDS module', 'VCC GND W_CLK FQ_UD DATA RESET');
pins('CD74HC4067 analog mux', 'VCC GND S0 S1 S2 S3 SIG EN'); pins('USBasp programmer', 'VCC GND MOSI MISO SCK RST');
pins('PC817 opto board', 'VCC GND IN OUT'); pins('BN-880 GPS', 'VCC GND TX RX SDA SCL'); pins('4-channel optocoupler', 'VCC GND IN1 OUT1 IN2 OUT2 IN3 OUT3 IN4 OUT4');
pins('4-channel level shifter', 'VCC GND LV1 HV1 LV2 HV2 LV3 HV3 LV4 HV4'); pins('Zero-cross detector', 'VCC GND OUT AC');
for (const n of ['LDR light module', 'Sound sensor KY-038']) {
  pins(n, 'VCC GND AO DO'); BYID[n].p.out = { AO: 'a', DO: 'over' };
  BYID[n].note = 'DO switches when the reading passes the level set with the small screw on the board. Here that level is the middle, and DO goes high above it. Some real boards go low instead.';
}
for (const d of PARTS) if (d.cat === 'boards' && d.pins.includes('P0')) d.note = 'Simplified. The P0, P1… pin names are placeholders, not the real names printed on this board.';
}
// shown first inside each group until you make your own order
const FAVOURITES = ['ESP32 DevKit 38-pin', 'ESP32 DevKit 30-pin', 'Arduino Uno R3', 'Arduino Nano', 'NodeMCU ESP8266', 'Raspberry Pi Pico',
  'HC-SR04 distance', 'MPU-6050 motion', 'BMP280 pressure', 'DHT22 temperature and humidity', 'DHT11 temperature and humidity', 'DS18B20 temperature', 'PIR motion sensor HC-SR501', 'LDR light module', 'IR obstacle sensor', 'Soil moisture sensor', 'MQ-2 gas sensor',
  'BC547', '2N2222', '2N3904', 'BC557', '2N7000', 'IRFZ44N', 'IRLZ44N', 'TIP120',
  '1.3" OLED SH1106', '0.96" OLED 128×64', 'LCD 16×2 with I2C', 'LCD 16×2 (parallel)',
  '2S 18650 pack 7.4V', '18650 Li-ion cell', '5V bench supply', '9V battery', '4×AA holder 6V', '7805 regulator', 'AMS1117-3.3 regulator', 'LM2596 buck module', 'MT3608 boost module', 'TP4056 charger module',
  'Push button 6mm', 'Slide switch SPDT', '1-channel relay module 5V', 'Active buzzer 5V',
  'Red LED 5mm', 'Green LED 5mm', '1N4007', '1N4148', '1N5819',
  'Carbon film resistor ¼W', 'Metal film resistor ¼W', 'Electrolytic capacitor 16V', 'Ceramic capacitor', 'Potentiometer linear B',
  'SG90 servo', 'L298N motor driver', 'BO gear motor', 'MG996R servo', 'HC-05 Bluetooth', 'nRF24L01+', 'NEO-6M GPS', 'NEO-M8N GPS', 'BN-220 GPS', 'BN-880 GPS', 'NE555', 'LM358', '74HC595', '74HC00'];
