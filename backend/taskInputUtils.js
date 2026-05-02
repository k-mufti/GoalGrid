import db from './database.js';

export const TASK_INPUT_TYPES = new Set(['number', 'short_text', 'long_text', 'select']);

function parseOptions(rawOptions) {
  if (Array.isArray(rawOptions)) {
    return rawOptions.map(v => String(v).trim()).filter(Boolean);
  }
  if (typeof rawOptions === 'string') {
    return rawOptions
      .split('\n')
      .map(v => v.trim())
      .filter(Boolean);
  }
  return [];
}

export function normalizeTaskInputs(inputs) {
  if (!Array.isArray(inputs)) return [];

  const normalized = inputs.map((input, idx) => {
    const inputType = TASK_INPUT_TYPES.has(input?.input_type) ? input.input_type : 'short_text';
    const label = String(input?.label || '').trim();
    const required = Boolean(input?.required);
    const feedsGoalMetric = Boolean(input?.feeds_goal_metric);
    const unit = inputType === 'number' ? String(input?.unit || '').trim() : '';
    const options = inputType === 'select' ? parseOptions(input?.options) : [];

    if (!label) {
      throw new Error('Each task input needs a label');
    }
    if (inputType === 'select' && options.length === 0) {
      throw new Error(`Select input "${label}" needs at least one option`);
    }

    return {
      label,
      input_type: inputType,
      unit,
      required: required ? 1 : 0,
      feeds_goal_metric: feedsGoalMetric ? 1 : 0,
      options_json: JSON.stringify(options),
      sort_order: idx,
    };
  });

  const metricInputs = normalized.filter(input => input.feeds_goal_metric);
  if (metricInputs.some(input => input.input_type !== 'number')) {
    throw new Error('Only numeric task inputs can feed goal progress');
  }
  if (metricInputs.length > 1) {
    throw new Error('Only one task input can feed goal progress');
  }

  return normalized;
}

export function replaceTemplateInputs(templateId, inputs) {
  const normalized = normalizeTaskInputs(inputs);
  const clear = db.prepare('DELETE FROM task_template_inputs WHERE template_id = ?');
  const insert = db.prepare(`
    INSERT INTO task_template_inputs (
      template_id,
      label,
      input_type,
      unit,
      required,
      feeds_goal_metric,
      options_json,
      sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    clear.run(templateId);
    normalized.forEach(input => {
      insert.run(
        templateId,
        input.label,
        input.input_type,
        input.unit,
        input.required,
        input.feeds_goal_metric,
        input.options_json,
        input.sort_order
      );
    });
  });

  tx();
}

export function getTemplateInputsMap(templateIds) {
  const ids = Array.from(new Set((templateIds || []).filter(Boolean)));
  const map = new Map();
  ids.forEach(id => map.set(id, []));
  if (ids.length === 0) return map;

  const rows = db.prepare(`
    SELECT *
    FROM task_template_inputs
    WHERE template_id IN (${ids.map(() => '?').join(',')})
    ORDER BY sort_order ASC, id ASC
  `).all(...ids);

  for (const row of rows) {
    const entry = {
      ...row,
      required: !!row.required,
      feeds_goal_metric: !!row.feeds_goal_metric,
      options: row.options_json ? JSON.parse(row.options_json) : [],
    };
    if (!map.has(row.template_id)) map.set(row.template_id, []);
    map.get(row.template_id).push(entry);
  }

  return map;
}

export function attachInputsToTemplates(templates) {
  const inputsMap = getTemplateInputsMap(templates.map(template => template.id));
  return templates.map(template => ({
    ...template,
    inputs: inputsMap.get(template.id) || [],
  }));
}

export function cloneTemplateInputsToInstance(templateId, taskInstanceId) {
  if (!templateId) return;
  const templateInputs = getTemplateInputsMap([templateId]).get(templateId) || [];
  if (templateInputs.length === 0) return;

  const insert = db.prepare(`
    INSERT INTO task_instance_inputs (
      task_instance_id,
      template_input_id,
      label,
      input_type,
      unit,
      required,
      feeds_goal_metric,
      options_json,
      sort_order,
      value_text,
      value_number
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)
  `);

  templateInputs.forEach(input => {
    insert.run(
      taskInstanceId,
      input.id,
      input.label,
      input.input_type,
      input.unit || '',
      input.required ? 1 : 0,
      input.feeds_goal_metric ? 1 : 0,
      JSON.stringify(input.options || []),
      input.sort_order ?? 0
    );
  });
}

export function getInstanceInputsMap(instanceIds) {
  const ids = Array.from(new Set((instanceIds || []).filter(Boolean)));
  const map = new Map();
  ids.forEach(id => map.set(id, []));
  if (ids.length === 0) return map;

  const rows = db.prepare(`
    SELECT *
    FROM task_instance_inputs
    WHERE task_instance_id IN (${ids.map(() => '?').join(',')})
    ORDER BY sort_order ASC, id ASC
  `).all(...ids);

  for (const row of rows) {
    const entry = {
      ...row,
      required: !!row.required,
      feeds_goal_metric: !!row.feeds_goal_metric,
      options: row.options_json ? JSON.parse(row.options_json) : [],
    };
    if (!map.has(row.task_instance_id)) map.set(row.task_instance_id, []);
    map.get(row.task_instance_id).push(entry);
  }

  return map;
}

export function attachInputsToInstances(instances) {
  const inputsMap = getInstanceInputsMap(instances.map(instance => instance.id));
  return instances.map(instance => ({
    ...instance,
    inputs: inputsMap.get(instance.id) || [],
  }));
}

export function updateTaskInstanceInputValues(taskInstanceId, inputValues) {
  if (!Array.isArray(inputValues)) return;

  const existingRows = db.prepare(
    'SELECT * FROM task_instance_inputs WHERE task_instance_id = ?'
  ).all(taskInstanceId);
  const existingMap = new Map(existingRows.map(row => [row.id, row]));
  const update = db.prepare(
    'UPDATE task_instance_inputs SET value_text = ?, value_number = ? WHERE id = ? AND task_instance_id = ?'
  );

  const tx = db.transaction(() => {
    for (const entry of inputValues) {
      const existing = existingMap.get(entry?.id);
      if (!existing) continue;

      let valueText = null;
      let valueNumber = null;

      if (existing.input_type === 'number') {
        if (entry?.value_number !== null && entry?.value_number !== undefined && entry?.value_number !== '') {
          const numeric = Number(entry.value_number);
          if (!Number.isFinite(numeric)) {
            throw new Error(`Input "${existing.label}" must be a valid number`);
          }
          valueNumber = numeric;
          valueText = String(numeric);
        }
      } else {
        const nextText = String(entry?.value_text || '').trim();
        if (nextText) {
          valueText = nextText;
        }
      }

      update.run(valueText, valueNumber, existing.id, taskInstanceId);
    }
  });

  tx();
}

export function getMissingRequiredInputs(taskInstanceId) {
  return db.prepare(`
    SELECT label
    FROM task_instance_inputs
    WHERE task_instance_id = ?
      AND required = 1
      AND (
        (input_type = 'number' AND value_number IS NULL)
        OR (input_type != 'number' AND (value_text IS NULL OR TRIM(value_text) = ''))
      )
    ORDER BY sort_order ASC, id ASC
  `).all(taskInstanceId);
}

export function getPrimaryMetricValue(taskInstanceId) {
  const directRow = db.prepare(`
    SELECT value_number
    FROM task_instance_inputs
    WHERE task_instance_id = ?
      AND feeds_goal_metric = 1
      AND input_type = 'number'
    LIMIT 1
  `).get(taskInstanceId);

  if (directRow?.value_number != null) {
    return directRow.value_number;
  }

  const fallbackRows = db.prepare(`
    SELECT
      tii.value_number,
      COALESCE(tt.feeds_goal_metric, 0) as template_feeds_goal_metric
    FROM task_instance_inputs tii
    JOIN task_instances ti ON tii.task_instance_id = ti.id
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
    WHERE tii.task_instance_id = ?
      AND tii.input_type = 'number'
      AND tii.value_number IS NOT NULL
    ORDER BY tii.sort_order ASC, tii.id ASC
  `).all(taskInstanceId);

  if (fallbackRows.length === 1 && fallbackRows[0].template_feeds_goal_metric) {
    return fallbackRows[0].value_number;
  }

  return null;
}
