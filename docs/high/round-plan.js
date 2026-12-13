'use strict';

// Select three complete exchanges without altering the stored five-round lesson.
const classroomRoundPlan = {
  count: 3,
  stages: ['理解題意', '引導思考', '確認理解'],
  select(source, subject, grade) {
    const indices = source.rounds.length === 3 ? [0, 1, 2]
      : subject === 'math' && String(grade) === '5' ? [0, 1, 4] : [0, 2, 4];
    if (indices.some(index => !source.rounds[index])) throw new Error('課程輪次資料不完整，請確認課程檔案。');
    return {...source, rounds: indices.map(index => source.rounds[index]), roundSourceIndices: indices};
  }
};
