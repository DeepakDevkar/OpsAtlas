export function getPagination(query = {}) {
  const parse = (value, fallback, maximum, name) => {
    if (value === undefined || value === '') return fallback;
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw Object.assign(new Error(`${name} must be a positive integer`), { statusCode: 400 });
    }
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number > maximum) {
      throw Object.assign(new Error(`${name} exceeds the allowed maximum`), { statusCode: 400 });
    }
    return number;
  };
  const page = parse(query.page, 1, 100000, 'Page');
  const limit = parse(query.limit, 10, 50, 'Limit');

  return { page, limit, skip: (page - 1) * limit };
}
