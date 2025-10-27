import { describe, it, expect, beforeAll, vi } from 'vitest';
import { importGraduationRequirements } from '../src/services/degree.service';
import path from 'path';
import fs from 'fs/promises';
import yaml from 'yaml';
import { Program } from '../src/models/academic.schema';

describe('Degree Import Tests', () => {
  beforeAll(async () => {
    // Setup any test environment requirements here
  });

  it('should successfully parse degree requirements from YAML', async () => {
    // Arrange
    const yamlPath = path.join(__dirname, '..', 'data', 'degrees', 'sample-degree.yaml');
    const yamlContent = await fs.readFile(yamlPath, 'utf-8');
    const expectedPrograms = yaml.parse(yamlContent);

    // Act 
    const result = await importGraduationRequirements(yamlPath);

    // Assert
    expect(result).toBeTruthy();
    expect(Array.isArray(result)).toBe(true);
    
    // Check that we got the right number of programs
    expect(result.length).toBe(expectedPrograms.length);

    // Test the first program (CSE Major) specifically
    const cseMajor = result.find(p => p.name === "Computer Science" && p.type === "Major");
    expect(cseMajor).toBeTruthy();
    expect(cseMajor.programCode).toBe("CSE");
    expect(cseMajor.degree).toBe("Bachelor of Science");

    // Verify admission requirements exist
    expect(cseMajor.admissionRequisite).toBeTruthy();
    expect(cseMajor.admissionRequisite.type).toBe("AND");

    // Verify degree requirements exist
    expect(cseMajor.degreeRequisite).toBeTruthy();
    expect(cseMajor.degreeRequisite.type).toBe("AND");

    // Test that the requirements are structured correctly
    expect(cseMajor.admissionRequisite.children).toHaveLength(2);
    expect(cseMajor.admissionRequisite.children[0].type).toBe("CONSTRAINT");
    expect(cseMajor.admissionRequisite.children[1].type).toBe("ATTRIBUTE");

    // Test effectiveTerm
    expect(cseMajor.effectiveTerm).toBe(20243);
  });

  it('should throw an error for invalid YAML file path', async () => {
    await expect(importGraduationRequirements('invalid/path.yaml'))
      .rejects
      .toThrow();
  });
});