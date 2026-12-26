// Ready-made circuits. parts: [part name, holes | [x,y] for loose modules, settings]. Wire ends "0.1" = loose part 0, pin 1.
const STARTERS = [
  { name: 'Light your first LED', parts: [['5V bench supply', [330, 40]], ['Carbon film resistor ¼W', ['b3', 'b7'], { value: 330 }], ['Red LED 5mm', ['d7', 'd8']]],
    wires: [['0.0', 'L+1'], ['0.1', 'L-1'], ['L+3', 'a3'], ['a8', 'L-8']] },
  { name: 'LED with a push button', parts: [['5V bench supply', [330, 40]], ['Push button 6mm', ['b3', 'b6']], ['Carbon film resistor ¼W', ['c6', 'c10'], { value: 330 }], ['Green LED 5mm', ['d10', 'd11']]],
    wires: [['0.0', 'L+1'], ['0.1', 'L-1'], ['L+3', 'a3'], ['a11', 'L-11']] },
  { name: 'Rover distance sensor, safe for ESP32', parts: [['ESP32 DevKit 38-pin', [340, 20]], ['HC-SR04 distance', [340, 460]], ['Carbon film resistor ¼W', ['a10', 'a13'], { value: 1000 }], ['Carbon film resistor ¼W', ['b13', 'b16'], { value: 1000 }], ['Carbon film resistor ¼W', ['c16', 'c19'], { value: 1000 }]],
    wires: [['0.18', '1.0'], ['0.13', '1.3'], ['0.26', '1.1'], ['1.2', 'e10'], ['0.4', 'e13'], ['e19', '0.19']] },
  { name: 'Motor switched by a transistor', parts: [['4×AA holder 6V', [330, 40]], ['DC motor 6V', [330, 180]], ['TIP120', ['c12', 'c13', 'c14']], ['Carbon film resistor ¼W', ['b8', 'b12'], { value: 1000 }], ['Push button 6mm', ['d4', 'd8']], ['1N4007', ['h13', 'h9']]],
    wires: [['0.0', 'L+1'], ['0.1', 'L-1'], ['L+4', 'a4'], ['L+9', 'j9'], ['1.0', 'i9'], ['1.1', 'i13'], ['a13', 'j13'], ['a14', 'L-14']] },
  { name: 'Blinking LED with a 555 timer', parts: [['5V bench supply', [330, 40]], ['NE555', ['e5', 'e6', 'e7', 'e8', 'f8', 'f7', 'f6', 'f5']], ['Carbon film resistor ¼W', ['h5', 'h11'], { value: 1000 }], ['Carbon film resistor ¼W', ['i11', 'i15'], { value: 47000 }], ['Electrolytic capacitor 16V', ['a15', 'a18'], { value: 1e-5 }], ['Carbon film resistor ¼W', ['b7', 'b21'], { value: 470 }], ['Red LED 5mm', ['c21', 'c22']]],
    wires: [['0.0', 'L+1'], ['0.1', 'L-1'], ['0.0', 'R+1'], ['0.1', 'R-1'], ['L-5', 'a5'], ['j5', 'R+5'], ['a8', 'R+8'], ['g7', 'g15'], ['b6', 'g15'], ['j11', 'j6'], ['f15', 'b15'], ['a18', 'L-18'], ['a22', 'L-22']] },
];
if (typeof module !== 'undefined') module.exports = { STARTERS };
