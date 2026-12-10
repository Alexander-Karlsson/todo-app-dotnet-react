namespace TodoApp.Api.Contracts;

public sealed record TodoResponse(
    int Id,
    string Title,
    bool IsCompleted,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt);
