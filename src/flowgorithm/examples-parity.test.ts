import { describe, expect, it } from 'vitest';
import { executeFlowProgram, parseFlowgorithmXml, serializeFlowgorithmXml } from './index';

const macosExamples = import.meta.glob('/.ignore/flowgorithm/examples-macos/*.fprg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const repoExamples = import.meta.glob('/.fprg-files/**/*.fprg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function example(map: Record<string, string>, fileName: string): string {
  const entry = Object.entries(map).find(([path]) => path.endsWith(`/${fileName}`));
  if (entry === undefined) {
    throw new Error(`Example not found: ${fileName}`);
  }
  return entry[1];
}

function runExample(
  map: Record<string, string>,
  fileName: string,
  inputs: readonly string[] = [],
  random?: () => number
) {
  const program = parseFlowgorithmXml(example(map, fileName));
  return executeFlowProgram(program, { inputs, random });
}

// The external macOS examples live in the gitignored .ignore/ folder and are
// absent on CI, so these tests run only where the fixtures exist.
describe.skipIf(Object.keys(macosExamples).length === 0)('macOS Flowgorithm examples parity', () => {
  it('loads and round-trips all 26 external examples', () => {
    const entries = Object.entries(macosExamples);
    expect(entries).toHaveLength(26);
    for (const [path, xml] of entries) {
      const parsed = parseFlowgorithmXml(xml);
      const reparsed = parseFlowgorithmXml(serializeFlowgorithmXml(parsed));
      expect(reparsed, path).toEqual(parsed);
    }
  });

  it('runs Area of Circle and Area of Triangle', () => {
    expect(runExample(macosExamples, 'Area of Circle.fprg', ['5']).output).toBe(
      'Please enter the radius of a circle\nThe area is 78.5\n'
    );
    expect(runExample(macosExamples, 'Area of Triangle.fprg', ['4', '6']).output).toBe(
      'Please enter the base of the triangle\nPlease enter the height of the triangle\nThe area of the triangle is 12\n'
    );
  });

  it('runs Age Vote and Go Do It branches', () => {
    expect(runExample(macosExamples, 'Age Vote.fprg', ['20']).output).toBe(
      'How old are you?\nGo vote!\n'
    );
    expect(runExample(macosExamples, 'Age Vote.fprg', ['16']).output).toBe(
      'How old are you?\nSorry, not yet\n'
    );
    expect(runExample(macosExamples, 'Go Do It.fprg', ['n']).output).toBe(
      'Is there something you need to do? (y/n)\nStop lying!\nGo do it\n'
    );
    expect(runExample(macosExamples, 'Go Do It.fprg', ['y']).output).toBe(
      'Is there something you need to do? (y/n)\nGo do it\n'
    );
  });

  it('runs nested If blocks with no-newline output (Es_week3bis)', () => {
    expect(runExample(macosExamples, 'Es_week3bis.fprg', ['17']).output).toBe(
      'Quanti anni hai?\nSei minorenne! Non puoi votare.\n'
    );
    expect(runExample(macosExamples, 'Es_week3bis.fprg', ['30']).output).toBe(
      'Quanti anni hai?\nPuoi votare per la Camera e per il Senato.Puoi anche candidarti alla Camera\n'
    );
    expect(runExample(macosExamples, 'Es_week3bis.fprg', ['50']).output).toBe(
      'Quanti anni hai?\nPuoi votare per la Camera e per il Senato.Puoi anche candidarti alla Camera o al Senato\n'
    );
  });

  it('runs For and While loops over 1..100 and descending 99 bottles', () => {
    const oneToHundred = `${Array.from({ length: 100 }, (_, index) => String(index + 1)).join('\n')}\n`;
    expect(runExample(macosExamples, 'For.fprg').output).toBe(oneToHundred);
    expect(runExample(macosExamples, 'While.fprg').output).toBe(oneToHundred);

    const bottlesFor = runExample(macosExamples, '99 Bottles of Beer - For.fprg');
    const bottlesWhile = runExample(macosExamples, '99 Bottles of Beer - While.fprg');
    expect(bottlesFor.outputs).toEqual(bottlesWhile.outputs);
    expect(bottlesFor.outputs).toHaveLength(99);
    expect(bottlesFor.outputs[0]).toBe('99 bottles of beer on the wall');
    expect(bottlesFor.outputs[1]).toBe('98 bottles of beer on the wall');
    expect(bottlesFor.outputs[98]).toBe('One bottle of beer on the wall');
  });

  it('runs arrays, strings, conversions and factorial examples', () => {
    expect(runExample(macosExamples, 'Array - Squares.fprg').outputs).toEqual([
      '0',
      '1',
      '4',
      '9',
      '16',
      '25',
      '36',
      '49',
      '64',
      '81',
    ]);
    expect(runExample(macosExamples, 'String - Name.fprg', ['Flowgorithm']).outputs).toEqual(
      'Flowgorithm'.split('')
    );
    expect(runExample(macosExamples, 'Tip Calculator.fprg', ['200']).output).toBe(
      'How much is the bill?\nThe tip is $30\nThe total, with tax, is $230\n'
    );
    expect(runExample(macosExamples, 'FATTORIALE.fprg', ['5']).output).toBe(
      'Inserire il numero di cui vuoi il calcolo del fattoriale \nIl fattoriale del numero inserito è 120\n'
    );
    expect(
      runExample(macosExamples, '0020-minimo3numerialtenativa.fprg', ['5', '2', '9']).output
    ).toBe(
      'Inserire il primo numero\nInserire il secondo numero\nInserire il terzo numero\nIl minimo tra 5, 2 e 9 e\' uguale a 2\n'
    );
  });

  it('runs a user function example (Function - Circle)', () => {
    expect(runExample(macosExamples, 'Function - Circle.fprg', ['5']).output).toBe(
      'Input the radius of the circle\nArea is 78.5398163397448\n'
    );
  });
});

describe('repository Flowgorithm examples parity', () => {
  it('loads and round-trips all repository .fprg examples', () => {
    const entries = Object.entries(repoExamples);
    expect(entries.length).toBeGreaterThanOrEqual(30);
    for (const [path, xml] of entries) {
      const parsed = parseFlowgorithmXml(xml);
      const reparsed = parseFlowgorithmXml(serializeFlowgorithmXml(parsed));
      expect(reparsed, path).toEqual(parsed);
    }
  });

  it('runs Area of Circle from the repository fixtures', () => {
    expect(runExample(repoExamples, 'Area of Circle.fprg', ['5']).output).toBe(
      'Please enter the radius of a circle\nThe area is 78.5\n'
    );
  });

  it('runs Divisibile per 2 o per 3 branches from the repository fixtures', () => {
    const prompt =
      'dammi un numero e ti dirò se è divisibile per 2, per 3,  per entrambi, o se non è divisibile per nessuno dei due\n';
    expect(
      runExample(repoExamples, 'Divisibile per 2 o per3 o per entrambi o nessuno.fprg', ['6'])
        .output
    ).toBe(`${prompt}Il tuo numero è divisibile sia per 2 sia per 3\n`);
    expect(
      runExample(repoExamples, 'Divisibile per 2 o per3 o per entrambi o nessuno.fprg', ['5'])
        .output
    ).toBe(`${prompt}Il tuo numero non è divisibile ne per 2 ne per 3\n`);
    expect(
      runExample(repoExamples, 'Divisibile per 2 o per3 o per entrambi o nessuno.fprg', ['2'])
        .output
    ).toBe(`${prompt}Il tuo numero è divisibile per 2\n`);
  });

  it('runs Dato N with loops and output formatting from the repository fixtures', () => {
    expect(
      runExample(
        repoExamples,
        'Dato N in input N maggiore di 1 stampare i numeri divisibili per 3 e stampare la somma dei numeri divisibili per 5.fprg',
        ['13']
      ).output
    ).toBe("12\n9\n6\n3\nla soma dei valori di ''13'' diviso per 5 è: \n15\n");
  });

  it('runs ore parcheggio with Real formatting from the repository fixtures', () => {
    const name = 'ore parcheggio.fprg';
    expect(runExample(repoExamples, name, ['4']).output).toBe(
      'Inserire il numero di ore che hai parcheggiato\ndevi pagare €7\n'
    );
    expect(runExample(repoExamples, name, ['1']).output).toBe(
      'Inserire il numero di ore che hai parcheggiato\ndevi pagare €2.00\n'
    );
  });
});
