/**
 * Hands-On Task Workbench, Auto-Checker, Time Tracker & Authorship Telemetry
 * DJM50272 - Control Systems ILC (Politeknik Merlimau Melaka)
 * - Injects a scaffolded Hands-On Coding Workbench into every .card-task across Topics 1-5 & Bonus Reference
 * - Provides Starter Code templates, instant C/SQL/Pseudocode Requirement & Syntax Auto-Checker,
 *   Simulated Console / Serial Output preview, and 1-click OnlineGDB / Wokwi sandbox launch
 * - Fairly excludes loaded starter-template characters from paste penalties while requiring genuine student edits
 * - Logs active elapsed time, auto-check pass count, and typing authenticity evidence to Google Sheets (Rekod_Kemajuan_Kuiz)
 */
(function () {
  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}m ${String(r).padStart(2, '0')}s`;
  }

  function detectTopicId() {
    const path = (window.location.pathname.split('/').pop() || '').toLowerCase();
    if (path === 'bonus-functions.html') return 'Bonus';
    const m = path.match(/topic(\d)\.html/);
    return m ? m[1] : '1';
  }

  // Catalog of scaffolded hands-on tasks across Topics 1-5 & Bonus Reference
  const TASK_CATALOG = {
    't1-ipo-temp': {
      sandbox: 'none',
      starter:
`IPO CHART:
- Input: celsius (temperature in C)
- Process: /* TODO: write Fahrenheit conversion formula */
- Output: /* TODO: state output variable & unit */

PSEUDOCODE:
BEGIN
  INPUT celsius
  /* TODO: SET fahrenheit = ... */
  /* TODO: OUTPUT fahrenheit */
END

MANUAL TEST CHECK:
- Test input: 100 C -> Expected output: /* TODO */ F`,
      checks: [
        { label: 'Identifies Input (celsius) and Output (fahrenheit)', test: c => /celsius/i.test(c) && /fahrenheit/i.test(c) },
        { label: 'Writes conversion formula (9 / 5 or 1.8) + 32', test: c => /(9\s*(\.0)?\s*\/\s*5|1\.8)/.test(c) && /\+\s*32/.test(c) },
        { label: 'Includes structured pseudocode keywords (BEGIN / INPUT / OUTPUT / END)', test: c => /\bBEGIN\b/i.test(c) && /\b(OUTPUT|PRINT|DISPLAY)\b/i.test(c) && /\bEND\b/i.test(c) },
        { label: 'Verifies manual test value (e.g. 0 C -> 32 F or 100 C -> 212 F)', test: c => /\b(32|77|212)\b/.test(c) && !/\/\*\s*TODO\s*\*\//.test(c) }
      ],
      simOutput: 'Design Check Passed!\nTest Trace: Input 0 C -> 32.0 F | Input 100 C -> 212.0 F\nReady to translate into ISO C in Section 1.5!'
    },
    't1-id-clinic': {
      sandbox: 'onlinegdb',
      starter:
`// Valid identifiers from list: student_mark, _sensor, roomTemp
// Invalid: 2ndValue (starts with digit), total-value (hyphen), float (keyword)
#include <stdio.h>

int main(void) {
    /* TODO: declare one const (e.g. const float MAX_TEMP = 80.0f;) */
    /* TODO: declare at least one valid variable (e.g. roomTemp) and print both */
    return 0;
}`,
      checks: [
        { label: 'Uses const keyword to declare a constant', test: c => /\bconst\s+(int|float|double|char)\b/.test(c) },
        { label: 'Uses at least one valid identifier (student_mark, _sensor, or roomTemp)', test: c => /\b(student_mark|_sensor|roomTemp)\b/.test(c) },
        { label: 'Does not declare invalid names (2ndValue or total-value) in code', test: c => {
          const codeOnly = c.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
          return !/\b2ndValue\b/.test(codeOnly) && !/total-value/.test(codeOnly);
        }},
        { label: 'Prints output with printf() and ends statements with ;', test: c => /\bprintf\s*\(/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'roomTemp = 27.5 C (Limit MAX_TEMP = 80.0 C)\nProcess exited with return code 0.'
    },
    't1-types-sizeof': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    int sampleCount = 12;
    double voltage = 24.5;
    char statusGrade = 'A';
    /* TODO: Use printf() to display voltage (%.2f), statusGrade (%c),
       and sizeof(double) using %zu */
    return 0;
}`,
      checks: [
        { label: 'Declares int, double (or float), and char variables', test: c => /\bint\b/.test(c) && /\b(double|float)\b/.test(c) && /\bchar\b/.test(c) },
        { label: 'Uses sizeof operator to inspect memory size in bytes', test: c => /\bsizeof\b/.test(c) },
        { label: 'Formats output using printf() specifiers', test: c => /\bprintf\s*\(/.test(c) && /%(\.\d+)?f|%c|%zu|%lu|%d/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'Samples = 12 | Voltage = 24.50 V | Grade = A | sizeof(double) = 8 bytes'
    },
    't1-temp-energy': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    float celsius = 25.0f, fahrenheit;
    double power_w = 60.0, time_h = 2.0;
    /* TODO 1: Read or assign celsius, then calculate fahrenheit = (celsius * 9.0f / 5.0f) + 32.0f; */
    /* TODO 2: Calculate energy_wh = power_w * time_h and energy_kwh = energy_wh / 1000.0; */
    /* TODO 3: Display fahrenheit and energy in Wh and kWh using printf() */
    return 0;
}`,
      checks: [
        { label: 'Uses floating-point division (9.0 / 5.0 or 9.0f / 5.0f, avoiding integer 9 / 5)', test: c => /(9\.0f?\s*\/\s*5|9\s*\/\s*5\.0f?|1\.8)/.test(c) },
        { label: 'Computes electrical energy (power * time) and kWh (/ 1000.0)', test: c => /\*/.test(c) && /1000/.test(c) },
        { label: 'Displays formatted results with printf()', test: c => /\bprintf\s*\(/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: '25.0 C = 77.0 F\nEnergy = 120.00 Wh (0.120 kWh)'
    },
    't2-overheat-85': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
#include <stdbool.h> // Portable C17 & C23 compatibility

int main(void) {
    const int LIMIT_C = 90;
    bool overheat = false;
    int temp_c = 95; /* TODO: Change temp_c to 85 and verify */

    if (temp_c > LIMIT_C)
        overheat = true;

    printf("Overheat: %s\\n", overheat ? "YES" : "NO");
    return 0;
}`,
      checks: [
        { label: 'Updates temp_c to 85', test: c => /\btemp_c\s*=\s*85\b/.test(c) },
        { label: 'Compares temp_c > LIMIT_C (90)', test: c => /temp_c\s*>\s*LIMIT_C/.test(c) },
        { label: 'Prints Overheat status and returns 0 from main()', test: c => /\bprintf\s*\(/.test(c) && /\breturn\s+0\s*;/.test(c) }
      ],
      simOutput: 'Overheat: NO\n(85 > 90 is false, so overheat remains false)'
    },
    't2-debug-clinic': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    double pressure_bar = 6.45   /* BUG 1: Missing semicolon */
    printf("System Pressure = %d bar\\n", pressur_bar); /* BUG 2 & 3: Wrong specifier & typo */
    return 0;
}`,
      checks: [
        { label: 'Bug 1 Fixed: Semicolon added after double pressure_bar = 6.45;', test: c => /pressure_bar\s*=\s*6\.45\s*;/.test(c) },
        { label: 'Bug 2 Fixed: Typo pressur_bar corrected to pressure_bar', test: c => !/\bpressur_bar\b/.test(c) && /printf\s*\([^;]*pressure_bar/.test(c) },
        { label: 'Bug 3 Fixed: Format specifier changed from %d to %.2f (or %f)', test: c => /%(\.\d+)?l?f/.test(c) && !/%d/.test(c) }
      ],
      simOutput: 'gcc -Wall -Wextra main.c -o main  --> 0 errors, 0 warnings!\nOutput: System Pressure = 6.45 bar'
    },
    't2-multi-header': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
/* TODO 1: Add #include <math.h> so sqrt() is declared */

/* Calculates diagonal length of a rectangular steel plate (mm) */
int main(void) {
    double width_mm = 30.0;
    double height_mm = 40.0;
    /* TODO 2: Compute double diagonal = sqrt(width_mm * width_mm + height_mm * height_mm); */
    /* TODO 3: Print "Plate Diagonal = %.2f mm\\n" and end with return 0; */
    return 0;
}`,
      checks: [
        { label: 'Includes both <stdio.h> and <math.h> preprocessor headers', test: c => /#include\s*<stdio\.h>/.test(c) && /#include\s*<math\.h>/.test(c) },
        { label: 'Uses sqrt(...) to calculate the plate diagonal', test: c => /\bsqrt\s*\(/.test(c) },
        { label: 'Prints formatted diagonal with printf() and ends main() with return 0;', test: c => /\bprintf\s*\([^;]*%(\.\d+)?l?f/.test(c) && /\breturn\s+0\s*;/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'gcc -Wall -Wextra plate.c -lm -o plate\nPlate Diagonal = 50.00 mm\n(Process exited with status 0)'
    },
    't3-binary-door': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    /* Bit 0 = motor on (1), Bit 2 = door closed (4 = 0b00000100) */
    unsigned int status = 0b00000101; /* TODO: Change so ONLY bit 2 (door) is 1 */
    printf("Decimal status = %u\\n", status);
    printf("Door bit 2 = %u | Motor bit 0 = %u\\n", (status >> 2) & 1U, status & 1U);
    return 0;
}`,
      checks: [
        { label: 'Sets status to 0b00000100 (or 0b100 / 4 / 1U << 2) so only bit 2 is 1', test: c => /(0b0*100\b|=\s*4\s*;|1U?\s*<<\s*2)/.test(c) && !/0b00000101/.test(c) },
        { label: 'Displays status output with printf()', test: c => /\bprintf\s*\(/.test(c) }
      ],
      simOutput: 'Decimal status = 4 (Binary: 100 / 00000100)\nDoor bit 2 = 1 | Motor bit 0 = 0'
    },
    't3-strtol-strict': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    char line[32] = "42abc\\n", *end;
    long count = strtol(line, &end, 10);
    /* TODO: Extend check so trailing non-newline characters (*end != '\\n' && *end != '\\0') are rejected */
    if (end == line) {
        puts("Invalid integer input.");
        return 1;
    }
    printf("Valid count = %ld\\n", count);
    return 0;
}`,
      checks: [
        { label: 'Calls strtol(line, &end, 10)', test: c => /\bstrtol\s*\(\s*line\s*,\s*&end\s*,\s*10\s*\)/.test(c) },
        { label: "Checks *end for leftover characters (*end != '\\n' && *end != '\\0')", test: c => /\*end\s*!=\s*'\\n'/.test(c) || /\*end\s*!=\s*'\\0'/.test(c) }
      ],
      simOutput: 'Input "42abc" -> Invalid integer input. (Rejected trailing "abc"!)\nInput "42"    -> Valid count = 42'
    },
    't3-cutting-io': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    double force_n, area_mm2, stress_mpa;
    /* TODO 1: Prompt and read force_n (N) and area_mm2 (mm^2) using scanf("%lf", &...) */
    /* TODO 2: Compute stress_mpa = force_n / area_mm2; */
    /* TODO 3: Print Stress to 2 decimal places (%.2f MPa) */
    return 0;
}`,
      checks: [
        { label: 'Uses scanf("%lf", &variable) with the & address operator for double inputs', test: c => /\bscanf\s*\(\s*"%lf"\s*,\s*&/.test(c) },
        { label: 'Computes stress = force / area', test: c => /\//.test(c) && !/\/\*\s*TODO/.test(c) },
        { label: 'Formats output to 2 decimal places with %.2f in printf()', test: c => /%\.2l?f/.test(c) }
      ],
      simOutput: 'Enter Force (N): 5000\nEnter Area (mm^2): 25.0\nTensile Stress: 200.00 MPa'
    },
    't3-file-append': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    /* TODO 1: Open "sensor_log.txt" in append mode ("a") */
    FILE *fp = NULL;
    /* TODO 2: Guard against fp == NULL */
    /* TODO 3: Write "Shift 2 Temp: 33.4 C\\n" with fprintf() and close with fclose(fp) */
    return 0;
}`,
      checks: [
        { label: 'Opens file in append mode: fopen("sensor_log.txt", "a")', test: c => /\bfopen\s*\(\s*"[^"]+"\s*,\s*"a"\s*\)/.test(c) },
        { label: 'Checks if (fp == NULL) before writing', test: c => /fp\s*==\s*NULL|!\s*fp/.test(c) },
        { label: 'Writes formatted log with fprintf(fp, ...) and closes with fclose(fp)', test: c => /\bfprintf\s*\(\s*fp\b/.test(c) && /\bfclose\s*\(\s*fp\s*\)/.test(c) }
      ],
      simOutput: '[sensor_log.txt updated in append mode]\nLine 1: Temp: 36.5 C\nLine 2: Shift 2 Temp: 33.4 C'
    },
    't4-state-80': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
enum State { IDLE, RUNNING, FAULT };

int main(void) {
    const char *name[] = { "IDLE", "RUNNING", "FAULT" };
    enum State state = IDLE;
    int temp_c = 95; /* TODO: Change temp_c to 80 and trace 3 ticks */

    for (int tick = 1; tick <= 3; tick++) {
        switch (state) {
            case IDLE:    state = RUNNING;                break;
            case RUNNING: if (temp_c > 90) state = FAULT; break;
            case FAULT:   break;
        }
        printf("Tick %d: %s\\n", tick, name[state]);
    }
    return 0;
}`,
      checks: [
        { label: 'Sets temp_c = 80', test: c => /\btemp_c\s*=\s*80\b/.test(c) },
        { label: 'Preserves switch (state) with break; in each case', test: c => /\bswitch\s*\(\s*state\s*\)/.test(c) && (c.match(/\bbreak\s*;/g) || []).length >= 2 }
      ],
      simOutput: 'Tick 1: RUNNING\nTick 2: RUNNING\nTick 3: RUNNING\n(Since 80 <= 90, machine stays safely in RUNNING state!)'
    },
    't4-loop-batch': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    double samples[5] = { 24.5, -999.0, 25.0, 25.5, -999.0 };
    double sum = 0.0;
    int validCount = 0;

    for (int i = 0; i < 5; i++) {
        /* TODO: If samples[i] < 0, skip faulty sensor reading using continue; */
        /* TODO: Otherwise add samples[i] to sum and increment validCount */
    }
    printf("Valid = %d | Mean = %.2f C\\n", validCount, sum / validCount);
    return 0;
}`,
      checks: [
        { label: 'Uses a for loop across all 5 readings', test: c => /\bfor\s*\(/.test(c) },
        { label: 'Filters negative readings (< 0) using continue;', test: c => /<\s*0/.test(c) && /\bcontinue\s*;/.test(c) },
        { label: 'Accumulates sum and increments validCount', test: c => /(sum\s*\+=|sum\s*=\s*sum\s*\+)/.test(c) && /(validCount\s*\+\+|\+\+\s*validCount|validCount\s*\+=\s*1)/.test(c) }
      ],
      simOutput: 'Valid = 3 | Mean = 25.00 C\n(2 faulty -999.0 readings cleanly skipped by continue!)'
    },
    't4-bounds-check': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    int temp_c[5] = { 61, 64, 70, 68, 66 };
    int count = sizeof temp_c / sizeof temp_c[0];
    int tests[2] = { 2, -1 }; /* Testing index 2 and index -1 */

    for (int k = 0; k < 2; k++) {
        int index = tests[k];
        /* TODO: Write if (index >= 0 && index < count) bounds guard and else message */
    }
    return 0;
}`,
      checks: [
        { label: 'Checks lower and upper bounds: index >= 0 && index < count', test: c => /index\s*>=\s*0\s*&&\s*index\s*<\s*count/.test(c) },
        { label: 'Tests both index 2 and -1 and prints results', test: c => /\b2\b/.test(c) && /-1/.test(c) && /\bprintf\s*\(/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'temp_c[2] = 70\nIndex -1 is out of range 0..4'
    },
    't4-vib-rms': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
#include <math.h>
#define N 8

int main(void) {
    double a_g[N] = { 0.02, -0.03, 0.04, -0.02,
                      0.05, -0.04, 0.03, -0.01 }; /* TODO: Change 0.05 to 0.30 */
    double sum_sq = 0.0;
    for (int i = 0; i < N; i++)
        sum_sq += a_g[i] * a_g[i];
    double rms = sqrt(sum_sq / N);
    printf("RMS = %.4f g\\n", rms);
    puts(rms > 0.05 ? "ALERT" : "Status: normal");
    return 0;
}`,
      checks: [
        { label: 'Updates spike sample from 0.05 to 0.30 in a_g[N]', test: c => /\b0\.30?\b/.test(c) },
        { label: 'Computes RMS via sqrt(sum_sq / N) from <math.h>', test: c => /\bsqrt\s*\(\s*sum_sq\s*\/\s*N\s*\)/.test(c) }
      ],
      simOutput: 'RMS = 0.1097 g\nALERT  (Exceeds 0.05 g vibration threshold!)'
    },
    't4-2d-max': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int main(void) {
    int temp[2][3] = {
        { 30, 35, 31 },
        { 28, 37, 30 }
    };
    int maxTemp = temp[0][0];

    /* TODO: Write nested for loops (row r = 0..1, col c = 0..2)
       to update maxTemp whenever temp[r][c] > maxTemp */

    printf("Peak Workshop Temperature = %d C\\n", maxTemp);
    return 0;
}`,
      checks: [
        { label: 'Uses nested for loops (outer row loop & inner column loop)', test: c => (c.match(/\bfor\s*\(/g) || []).length >= 2 },
        { label: 'Accesses 2D element temp[r][c] (or [row][col]) and updates maxTemp', test: c => /temp\s*\[[^\]]+\]\s*\[[^\]]+\]/.test(c) && />\s*maxTemp|maxTemp\s*</.test(c) }
      ],
      simOutput: 'Peak Workshop Temperature = 37 C (Found at Row 1, Column 1)'
    },
    't5-sql-webserver': {
      sandbox: 'none',
      starter:
`-- Task Part A: Write an SQL INSERT statement to log a reading from 'NODEMCU_LAB1'
-- (temp_c = 33.4, humidity = 70.5, distance_cm = 14.2) into sensor_readings:
INSERT INTO sensor_readings (device_id, temp_c, humidity, distance_cm)
VALUES ( /* TODO: fill values */ );`,
      checks: [
        { label: 'Uses INSERT INTO sensor_readings (...) VALUES (...)', test: c => /\bINSERT\s+INTO\s+sensor_readings\b/i.test(c) && /\bVALUES\b/i.test(c) },
        { label: 'Provides device_id string and numeric temp/humidity/distance values ending with ;', test: c => /'[^']+'/.test(c) && /\d+\.\d+/.test(c) && /;\s*$/.test(c.trim()) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'SQL Query OK, 1 row inserted into sensor_readings (id = 1, recorded_at = CURRENT_TIMESTAMP).'
    },
    't5-industrial-420ma': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

/* Industrial PT100 4-20 mA Transmitter (0.0 C at 4 mA -> 100.0 C at 20 mA)
   Live-Zero Fault Rule (NAMUR NE 43):
     - mA < 3.6  -> "FAULT: Wire Break / Power Loss"
     - mA > 20.5 -> "FAULT: Over-Range / Short Circuit"
     - Otherwise -> tempC = ((mA - 4.0) / 16.0) * 100.0 */

void check_transmitter(double mA) {
    /* TODO: Add if (mA < 3.6) wire-break check, else if (mA > 20.5) over-range check,
       else compute tempC = ((mA - 4.0) / 16.0) * 100.0 and print it with %.1f C */
}

int main(void) {
    double readings[3] = { 12.0, 0.0, 22.4 };
    for (int i = 0; i < 3; i++) {
        check_transmitter(readings[i]);
    }
    return 0;
}`,
      checks: [
        { label: 'Detects live-zero wire-break fault (mA < 3.6 or mA < 4.0)', test: c => /mA\s*<\s*(3\.6|4\.0|4)\b/.test(c) },
        { label: 'Detects over-range / short-circuit fault (mA > 20.5 or mA > 20.0)', test: c => /mA\s*>\s*(20\.5|20\.0|20)\b/.test(c) },
        { label: 'Applies linear 4-20 mA scaling formula ((mA - 4.0) / 16.0) * 100.0 and prints result', test: c => /mA\s*-\s*4(\.0)?/.test(c) && /16(\.0)?/.test(c) && /\bprintf\s*\(/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: '12.0 mA -> Temp: 50.0 C (OK)\n0.0 mA  -> FAULT: Wire Break / Power Loss\n22.4 mA -> FAULT: Over-Range / Short Circuit'
    },
    't5-isr-15ms': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
#include <stdbool.h>
static volatile bool tick_flag = false;
void timer_isr_sim(void) { tick_flag = true; }

int main(void) {
    int handled = 0;
    for (int ms = 1; ms <= 30; ms++) {
        if (ms % 10 == 0) timer_isr_sim(); /* TODO: Change 10 to 15 */
        if (tick_flag) {
            tick_flag = false;
            handled++;
            printf("Tick at %d ms\\n", ms);
        }
    }
    printf("Handled: %d\\n", handled);
    return 0;
}`,
      checks: [
        { label: 'Updates timer period check to ms % 15 == 0', test: c => /ms\s*%\s*15\s*==\s*0/.test(c) },
        { label: 'Keeps volatile bool tick_flag reset inside main loop', test: c => /\bvolatile\b/.test(c) && /tick_flag\s*=\s*false/.test(c) }
      ],
      simOutput: 'Tick at 15 ms\nTick at 30 ms\nHandled: 2'
    },
    't5-ultrasonic-alarm': {
      sandbox: 'wokwi',
      starter:
`// Board-specific Arduino C/C++ sketch (Test directly in Wokwi!)
#define TRIG_PIN   5
#define ECHO_PIN   18
#define ALARM_PIN  2

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(ALARM_PIN, OUTPUT);
}

void loop() {
  digitalWrite(TRIG_PIN, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  float distanceCm = (duration * 0.0343f) / 2.0f;

  /* TODO: If distanceCm > 0 && distanceCm < 15.0f, set ALARM_PIN HIGH and print "SAFETY STOP!",
     else set ALARM_PIN LOW and print distanceCm */
  delay(500);
}`,
      checks: [
        { label: 'Computes ultrasonic distance (duration * 0.0343) / 2', test: c => /0\.0343/.test(c) && /\/\s*2/.test(c) },
        { label: 'Checks safety threshold (< 15 or <= 15) with if-else', test: c => /distanceCm\s*<=?\s*15/.test(c) },
        { label: 'Drives ALARM_PIN with digitalWrite(..., HIGH / LOW)', test: c => /\bdigitalWrite\s*\(\s*ALARM_PIN\s*,\s*HIGH\s*\)/.test(c) && /\bdigitalWrite\s*\(\s*ALARM_PIN\s*,\s*LOW\s*\)/.test(c) }
      ],
      simOutput: '[Serial Monitor @ 115200 baud]\nDistance: 42.3 cm | Alarm: LOW\nDistance: 11.8 cm | SAFETY STOP! Alarm: HIGH'
    },
    'bonus-nodiscard': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>

int read_temp_c(void) {
    return 72;
}

int main(void) {
    /* TODO: Remove any ignored call so every call stores and uses the return value */
    int t = read_temp_c();
    printf("Temp = %d C\\n", t);
    return 0;
}`,
      checks: [
        { label: 'Captures return value in variable (int t = read_temp_c();) without discarding', test: c => /\bint\s+\w+\s*=\s*read_temp_c\s*\(\s*\)/.test(c) && !/^\s*read_temp_c\s*\(\s*\)\s*;/m.test(c) },
        { label: 'Prints captured temperature with printf()', test: c => /\bprintf\s*\(/.test(c) && !/\/\*\s*TODO/.test(c) }
      ],
      simOutput: 'gcc -Wall -Wextra -> 0 warnings!\nTemp = 72 C'
    },
    'bonus-callback-reject': {
      sandbox: 'onlinegdb',
      starter:
`#include <stdio.h>
typedef void (*event_cb)(void);
static int part_count = 0;
static int reject_count = 0;

void on_part_detected(void) { part_count++; }
/* TODO 1: Define void on_part_rejected(void) that increments reject_count */
void sensor_event(event_cb cb) { cb(); }

int main(void) {
    sensor_event(on_part_detected);
    sensor_event(on_part_detected);
    /* TODO 2: Trigger sensor_event(on_part_rejected) once and print both counts */
    return 0;
}`,
      checks: [
        { label: 'Defines void on_part_rejected(void) incrementing reject_count', test: c => /\bvoid\s+on_part_rejected\s*\(\s*void\s*\)/.test(c) && /reject_count\s*\+\+|\+\+\s*reject_count/.test(c) },
        { label: 'Calls sensor_event(on_part_rejected) and prints both counts', test: c => /sensor_event\s*\(\s*on_part_rejected\s*\)/.test(c) && /\bprintf\s*\(/.test(c) }
      ],
      simOutput: 'Accepted Parts: 2 | Rejected Parts: 1'
    },
    'bonus-assert-zero': {
      sandbox: 'onlinegdb',
      starter:
`#include <assert.h>
#include <stdio.h>

double rpm_from_period_ms(double period_ms) {
    /* TODO 1: Guard against period_ms <= 0.0 (return 0.0 safely instead of dividing by zero) */
    return 60000.0 / period_ms;
}

int main(void) {
    assert(rpm_from_period_ms(20.0) == 3000.0);
    assert(rpm_from_period_ms(60.0) == 1000.0);
    /* TODO 2: Add assert(rpm_from_period_ms(0.0) == 0.0); */
    puts("All tests passed (including 0.0 ms guard)!");
    return 0;
}`,
      checks: [
        { label: 'Adds guard condition (if (period_ms <= 0.0) return 0.0; or -1.0)', test: c => /period_ms\s*<=?\s*0(\.0)?/.test(c) },
        { label: 'Adds assert() unit test for 0.0 period', test: c => /assert\s*\(\s*rpm_from_period_ms\s*\(\s*0(\.0)?\s*\)/.test(c) }
      ],
      simOutput: 'All tests passed (including 0.0 ms guard)!'
    }
  };

  function hasBalancedBraces(code) {
    const clean = code.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"/g, '');
    let depth = 0;
    for (const ch of clean) {
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth < 0) return false;
      }
    }
    return depth === 0;
  }

  function runTaskChecks(code, cfg) {
    const results = [];
    if (cfg && Array.isArray(cfg.checks)) {
      cfg.checks.forEach((chk) => {
        let ok = false;
        try { ok = !!chk.test(code); } catch (e) { ok = false; }
        results.push({ label: chk.label, ok });
      });
    } else {
      results.push({ label: 'Solution written (>= 20 characters, no remaining TODO)', ok: code.length >= 20 && !/TODO/i.test(code) });
    }
    if (/#include|void\s+setup\s*\(|int\s+main\s*\(/.test(code)) {
      results.push({ label: 'Balanced curly braces { ... } in C code', ok: hasBalancedBraces(code) });
    }
    const passed = results.filter(r => r.ok).length;
    return { results, passed, total: results.length, allPassed: passed === results.length };
  }

  function analyzeAuthorship(code, stats) {
    const clean = String(code || '').trim();
    const totalChars = clean.length;
    // Exclude official starter template baseline from totalChars denominator when calculating paste ratio
    const userAddedChars = Math.max(15, totalChars - (stats.starterBaseline || 0));
    const pasted = Math.min(userAddedChars, stats.pastedChars);
    const pastePct = userAddedChars > 0 ? Math.min(100, Math.round((pasted / userAddedChars) * 100)) : 0;
    const activeSec = Math.max(1, stats.activeSeconds);
    const words = userAddedChars / 5;
    const wpm = Math.round((words / activeSec) * 60);

    let aiArtifacts = 0;
    if (/```[a-z]*\n/i.test(clean)) aiArtifacts++;
    if (/\b(Here is the|Below is a|Output the result to the console|This program demonstrates)\b/i.test(clean)) aiArtifacts++;
    if (stats.largeBursts >= 2) aiArtifacts++;

    let verdict = 'HUMAN-TYPED';
    let badge = '✅ HUMAN-TYPED';
    const reasons = [];

    if (pastePct >= 45 || (userAddedChars >= 120 && stats.keystrokes < userAddedChars * 0.22) || (pastePct >= 25 && aiArtifacts >= 1)) {
      verdict = 'HIGH_PASTE_POSSIBLE_AI';
      badge = `🚨 HIGH PASTE / POSSIBLE AI (${pastePct}% pasted)`;
      if (pastePct >= 45) reasons.push(`${pastePct}% pasted`);
      if (userAddedChars >= 120 && stats.keystrokes < userAddedChars * 0.22) reasons.push('very low manual keystrokes');
      if (aiArtifacts >= 1) reasons.push('AI/markdown copy pattern');
    } else if (pastePct >= 15 || (stats.tabSwitches >= 4 && pastePct >= 10) || (wpm > 145 && userAddedChars >= 100)) {
      verdict = 'MIXED_PARTIAL_PASTE';
      badge = `⚠️ MIXED / PARTIAL PASTE (${pastePct}% pasted)`;
      if (pastePct >= 15) reasons.push(`${pastePct}% pasted`);
      if (wpm > 145) reasons.push(`high speed ${wpm} WPM`);
      if (stats.tabSwitches >= 4) reasons.push(`${stats.tabSwitches} tab switches`);
    } else {
      reasons.push(`natural typing (${stats.keystrokes} keys, ${stats.edits} edits, ${pastePct}% paste)`);
    }

    return {
      verdict,
      badge,
      totalChars,
      pastePct,
      wpm,
      activeSec,
      reasonText: reasons.join('; ')
    };
  }

  function injectTaskWorkspace(card, idx, topicId) {
    if (card.querySelector('.djj-task-workspace')) return;
    const titleEl = card.querySelector('.card-task-title');
    const taskTitle = titleEl ? titleEl.textContent.trim().replace(/\s+/g, ' ') : `Task ${idx + 1}`;
    const taskId = card.getAttribute('data-task-id') || '';
    const cfg = TASK_CATALOG[taskId] || null;
    const sandboxType = cfg ? cfg.sandbox : 'onlinegdb';

    let sandboxBtnHtml = '';
    if (sandboxType === 'onlinegdb') {
      sandboxBtnHtml = `<button type="button" class="djj-btn-tool djj-task-sandbox" data-url="https://www.onlinegdb.com/online_c_compiler">🌐 Copy &amp; Run in OnlineGDB &#8599;</button>`;
    } else if (sandboxType === 'wokwi') {
      sandboxBtnHtml = `<button type="button" class="djj-btn-tool djj-task-sandbox" data-url="https://wokwi.com/projects/new/esp32">🔌 Copy &amp; Simulate in Wokwi &#8599;</button>`;
    }

    const wrap = document.createElement('div');
    wrap.className = 'djj-task-workspace';
    wrap.style.cssText = 'margin-top:0.9rem;padding-top:0.85rem;border-top:1.5px dashed #BBD3EA;';
    wrap.innerHTML = `
      <div class="djj-task-steps-bar" aria-label="Hands-on task workflow">
        <span class="djj-task-step-pill">1️⃣ Load Starter / Plan</span>
        <span class="djj-task-step-pill">2️⃣ Type Your Solution</span>
        <span class="djj-task-step-pill">3️⃣ Check &amp; Preview Output</span>
        <span class="djj-task-step-pill">4️⃣ Run Live &amp; Submit</span>
      </div>
      <div class="djj-task-toolbar">
        <strong style="color:#14304E;font-size:0.9rem;">🛠️ Hands-On Coding Workbench</strong>
        <div class="djj-task-tool-btns">
          ${cfg && cfg.starter ? `<button type="button" class="djj-btn-tool djj-task-load-starter">📋 Load Starter Template</button>` : ''}
          ${sandboxBtnHtml}
          <span class="djj-task-timer" style="font-size:0.81rem;font-weight:700;color:#1E69AA;background:#EFF6FB;padding:3px 9px;border-radius:999px;">⏱️ Time: 0m 00s</span>
        </div>
      </div>
      <textarea class="djj-task-editor" rows="8" spellcheck="false" placeholder="Click 'Load Starter Template' above or type your C code / task solution directly here..." style="width:100%;font-family:Consolas,'Courier New',monospace;font-size:0.87rem;line-height:1.45;padding:0.65rem 0.75rem;background:#18222E;color:#E2E8F0;border:1.5px solid #334155;border-radius:6px;resize:vertical;"></textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;flex-wrap:wrap;margin-top:0.55rem;">
        <span class="djj-task-meta" style="font-size:0.78rem;color:#46586C;">Active task time &amp; authentic typing cadence are logged to your self-study portfolio.</span>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
          <button type="button" class="djj-btn-check djj-task-verify">✔ Check Solution &amp; Preview Output</button>
          <button type="button" class="djj-task-submit" style="background:#1E69AA;color:#FFFFFF;border:none;padding:0.45rem 0.95rem;border-radius:5px;font-weight:700;font-size:0.85rem;cursor:pointer;">📤 Submit Task to Record</button>
        </div>
      </div>
      <div class="djj-task-check-box" role="region" aria-label="Task auto-check feedback"></div>
      <div class="djj-task-status" role="status" style="display:none;margin-top:0.55rem;padding:0.55rem 0.75rem;border-radius:6px;font-size:0.85rem;"></div>
    `;
    card.appendChild(wrap);

    const editor = wrap.querySelector('.djj-task-editor');
    const timerEl = wrap.querySelector('.djj-task-timer');
    const starterBtn = wrap.querySelector('.djj-task-load-starter');
    const sandboxBtn = wrap.querySelector('.djj-task-sandbox');
    const verifyBtn = wrap.querySelector('.djj-task-verify');
    const checkBox = wrap.querySelector('.djj-task-check-box');
    const submitBtn = wrap.querySelector('.djj-task-submit');
    const statusEl = wrap.querySelector('.djj-task-status');

    const stats = {
      started: false,
      activeSeconds: 0,
      keystrokes: 0,
      edits: 0,
      pastedChars: 0,
      pasteEvents: 0,
      largeBursts: 0,
      tabSwitches: 0,
      lastLen: 0,
      lastInputTs: 0,
      starterBaseline: 0,
      rawStarter: ''
    };

    function ensureTimerRunning() {
      if (stats.started) return;
      stats.started = true;
      setInterval(() => {
        if (document.visibilityState === 'visible') {
          stats.activeSeconds++;
          timerEl.textContent = '⏱️ Time: ' + formatTime(stats.activeSeconds);
        }
      }, 1000);
    }

    document.addEventListener('visibilitychange', () => {
      if (stats.started && document.visibilityState === 'hidden') {
        stats.tabSwitches++;
      }
    });

    if (starterBtn && cfg && cfg.starter) {
      starterBtn.addEventListener('click', () => {
        ensureTimerRunning();
        editor.value = cfg.starter;
        stats.rawStarter = cfg.starter.trim();
        stats.starterBaseline = cfg.starter.trim().length;
        stats.lastLen = editor.value.length;
        stats.lastInputTs = 0;
        editor.focus();
      });
    }

    if (sandboxBtn) {
      sandboxBtn.addEventListener('click', () => {
        const url = sandboxBtn.getAttribute('data-url');
        const txt = editor.value.trim() || (cfg && cfg.starter) || '';
        if (txt && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).catch(() => {});
        }
        window.open(url, '_blank', 'noopener,noreferrer');
      });
    }

    editor.addEventListener('focus', ensureTimerRunning);

    editor.addEventListener('keydown', (e) => {
      ensureTimerRunning();
      if (e.key === 'Backspace' || e.key === 'Delete') {
        stats.edits++;
      } else if (e.key.length === 1 || e.key === 'Enter' || e.key === 'Tab') {
        if (!e.ctrlKey && !e.metaKey) stats.keystrokes++;
      }
    });

    editor.addEventListener('paste', (e) => {
      ensureTimerRunning();
      const pastedText = (e.clipboardData || window.clipboardData)?.getData('text') || '';
      if (pastedText.length > 0) {
        stats.pasteEvents++;
        stats.pastedChars += pastedText.length;
        if (pastedText.length >= 40) stats.largeBursts++;
      }
    });

    editor.addEventListener('drop', (e) => {
      ensureTimerRunning();
      const droppedText = e.dataTransfer?.getData('text') || '';
      if (droppedText.length > 0) {
        stats.pasteEvents++;
        stats.pastedChars += droppedText.length;
        if (droppedText.length >= 40) stats.largeBursts++;
      }
    });

    editor.addEventListener('input', () => {
      const now = Date.now();
      const curLen = editor.value.length;
      const delta = curLen - stats.lastLen;
      if (delta >= 25 && stats.lastInputTs && (now - stats.lastInputTs) < 120) {
        stats.pastedChars += delta;
        stats.largeBursts++;
      }
      stats.lastLen = curLen;
      stats.lastInputTs = now;
    });

    function renderVerification() {
      const code = editor.value.trim();
      if (code.length < 10) {
        checkBox.style.display = 'block';
        checkBox.innerHTML = '<strong style="color:#991B1B;">⚠️ Write or load the starter template and complete the TODO steps first.</strong>';
        return null;
      }
      const report = runTaskChecks(code, cfg);
      checkBox.style.display = 'block';
      checkBox.innerHTML = `
        <div style="font-weight:800;color:${report.allPassed ? '#14532D' : '#92400E'};margin-bottom:0.35rem;">
          ${report.allPassed ? '✅ All Task Requirements Verified!' : `🔎 Task Check: ${report.passed}/${report.total} requirements met. Keep refining:`}
        </div>
        <ul style="margin:0 0 0.35rem 1.15rem;padding:0;">
          ${report.results.map(r => `<li style="color:${r.ok ? '#15803D' : '#B91C1C'};margin-bottom:0.2rem;">${r.ok ? '✅' : '❌'} ${esc(r.label)}</li>`).join('')}
        </ul>
        ${report.allPassed && cfg && cfg.simOutput ? `
          <div class="djj-task-terminal"><strong>Simulated Execution / Output Preview:</strong>\n${esc(cfg.simOutput)}</div>
        ` : ''}
      `;
      return report;
    }

    verifyBtn.addEventListener('click', () => {
      ensureTimerRunning();
      renderVerification();
    });

    submitBtn.addEventListener('click', async () => {
      const code = editor.value.trim();
      if (code.length < 10) {
        statusEl.style.display = 'block';
        statusEl.style.background = '#FEF2F2';
        statusEl.style.color = '#991B1B';
        statusEl.style.border = '1px solid #FCA5A5';
        statusEl.textContent = 'Please write at least 10 characters of your C code or task solution before submitting.';
        return;
      }
      if (stats.rawStarter && code === stats.rawStarter) {
        statusEl.style.display = 'block';
        statusEl.style.background = '#FFFBEB';
        statusEl.style.color = '#92400E';
        statusEl.style.border = '1px solid #FCD34D';
        statusEl.textContent = 'Please complete the TODO sections in the starter template before submitting.';
        return;
      }

      const checkReport = renderVerification();
      const checkLabel = checkReport ? `Checks: ${checkReport.passed}/${checkReport.total}` : 'Checked';
      const analysis = analyzeAuthorship(code, stats);
      const timeLabel = formatTime(analysis.activeSec);
      const scoreSummary = `${checkLabel} | ${analysis.badge} | Time: ${timeLabel}`;
      const snippet = code.replace(/\s+/g, ' ').slice(0, 100);
      const detail = `${taskTitle} | ${checkLabel} | Chars:${analysis.totalChars} | Keys:${stats.keystrokes} | Edits:${stats.edits} | Paste:${analysis.pastePct}% (${stats.pasteEvents}x) | Tabs:${stats.tabSwitches} | ${analysis.reasonText} | Code: ${snippet}`;

      statusEl.style.display = 'block';
      statusEl.style.background = '#FFF8E6';
      statusEl.style.color = '#7A5200';
      statusEl.style.border = '1px solid #E1AB37';
      statusEl.textContent = '☁️ Recording your hands-on task submission & time to lecturer dashboard...';
      submitBtn.disabled = true;

      let res = { ok: false };
      if (typeof DJMTracker !== 'undefined' && DJMTracker.logRecord) {
        res = await DJMTracker.logRecord('Task Submission', topicId, scoreSummary, detail);
      }

      submitBtn.disabled = false;
      if (res && res.ok) {
        statusEl.style.background = analysis.verdict === 'HIGH_PASTE_POSSIBLE_AI' ? '#FEF2F2' : '#E8F6EC';
        statusEl.style.color = analysis.verdict === 'HIGH_PASTE_POSSIBLE_AI' ? '#991B1B' : '#14532D';
        statusEl.style.border = analysis.verdict === 'HIGH_PASTE_POSSIBLE_AI' ? '1px solid #FCA5A5' : '1px solid #86EFAC';
        statusEl.textContent = `✅ Submitted & logged! (${scoreSummary})`;
      } else {
        statusEl.style.background = '#FEF2F2';
        statusEl.style.color = '#991B1B';
        statusEl.style.border = '1px solid #FCA5A5';
        statusEl.textContent = '⚠️ Saved locally in check panel, but could not sync to Google Sheets right now. Check your connection and retry.';
      }
    });
  }

  function initAllTasks() {
    const cards = document.querySelectorAll('.card-task');
    if (!cards.length) return;
    const topicId = detectTopicId();
    cards.forEach((card, idx) => injectTaskWorkspace(card, idx, topicId));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAllTasks);
  } else {
    initAllTasks();
  }
})();
