namespace TodoApp.Api.Data;

public class Todo
{
    public const int TitleMaxLength = 200;

    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public bool IsCompleted { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }
}
